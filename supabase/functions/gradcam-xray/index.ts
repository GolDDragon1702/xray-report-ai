import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const GRADIO_BASE = "https://ianpan-chest-x-ray-ai.hf.space";
const GRADIO_API_URL = `${GRADIO_BASE}/gradio_api/call`;

async function uploadToGradio(imageBase64: string): Promise<string> {
  // Extract raw base64 and mime type
  let rawBase64 = imageBase64;
  let mimeType = "image/png";
  if (imageBase64.startsWith('data:')) {
    const match = imageBase64.match(/^data:([^;]+);base64,(.+)$/);
    if (match) {
      mimeType = match[1];
      rawBase64 = match[2];
    }
  }

  const binaryStr = atob(rawBase64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }

  const ext = mimeType.includes('png') ? 'png' : 'jpg';
  const formData = new FormData();
  formData.append('files', new Blob([bytes], { type: mimeType }), `xray.${ext}`);

  const uploadResponse = await fetch(`${GRADIO_BASE}/gradio_api/upload`, {
    method: "POST",
    body: formData,
  });

  if (!uploadResponse.ok) {
    const errText = await uploadResponse.text();
    throw new Error(`Upload failed: ${uploadResponse.status} ${errText}`);
  }

  const uploadedFiles = await uploadResponse.json();
  if (!uploadedFiles?.[0]) {
    throw new Error("Upload returned no file path");
  }

  return uploadedFiles[0];
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, imageUrl } = await req.json();
    const input = imageBase64 || imageUrl;

    if (!input) {
      return new Response(
        JSON.stringify({ error: "Vui lòng cung cấp hình ảnh X-Ray" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Determine if input is a URL or base64
    const isUrl = input.startsWith('http://') || input.startsWith('https://');
    let inputData: Record<string, unknown>;

    if (isUrl) {
      // Download the image and upload to Gradio (external URLs are rejected by the space)
      console.log("Downloading image from URL:", input.substring(0, 80));
      const imgResponse = await fetch(input);
      if (!imgResponse.ok) {
        return new Response(
          JSON.stringify({ error: "Không thể tải ảnh từ URL" }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const imgBlob = await imgResponse.blob();
      const formData = new FormData();
      formData.append('files', imgBlob, 'xray.png');
      const uploadRes = await fetch(`${GRADIO_BASE}/gradio_api/upload`, { method: "POST", body: formData });
      if (!uploadRes.ok) {
        const err = await uploadRes.text();
        console.error("Upload error:", err);
        return new Response(
          JSON.stringify({ error: "Lỗi upload ảnh lên model" }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const uploaded = await uploadRes.json();
      console.log("Uploaded from URL, path:", uploaded[0]);
      inputData = { path: uploaded[0], orig_name: "xray.png", meta: { _type: "gradio.FileData" } };
    } else {
      console.log("Uploading base64 image to Gradio...");
      const filePath = await uploadToGradio(input);
      console.log("Upload successful, path:", filePath);
      inputData = { path: filePath, orig_name: "xray.png", meta: { _type: "gradio.FileData" } };
    }

    // Submit prediction
    console.log("Submitting prediction...");
    const submitResponse = await fetch(`${GRADIO_API_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ data: [inputData] }),
    });

    if (!submitResponse.ok) {
      const errText = await submitResponse.text();
      console.error("Submit error:", submitResponse.status, errText);
      return new Response(
        JSON.stringify({ error: "Lỗi khi gửi ảnh đến model GradCAM" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const submitData = await submitResponse.json();
    const eventId = submitData.event_id;

    if (!eventId) {
      console.error("No event_id returned");
      return new Response(
        JSON.stringify({ error: "Không nhận được phản hồi từ model" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Event ID:", eventId);

    // Poll for result - with retry
    let sseText = "";
    let attempts = 0;
    const maxAttempts = 3;

    while (attempts < maxAttempts) {
      attempts++;
      // Wait before polling to give model time to process
      if (attempts > 1) {
        await new Promise(r => setTimeout(r, 2000));
      }

      const resultResponse = await fetch(`${GRADIO_API_URL}/predict/${eventId}`, {
        method: "GET",
        headers: { "Accept": "text/event-stream" },
      });

      if (!resultResponse.ok) {
        console.error("Result fetch error:", resultResponse.status);
        continue;
      }

      sseText = await resultResponse.text();
      console.log(`SSE attempt ${attempts}, length:`, sseText.length);
      console.log("SSE content:", sseText.substring(0, 300));

      // Check if we got a complete event
      if (sseText.includes('event: complete')) break;
      // If we got an error that's not recoverable, break
      if (sseText.includes('event: error') && sseText.length > 50) break;
    }

    // Parse SSE events
    let resultData = null;
    const lines = sseText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('event: complete')) {
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].startsWith('data: ')) {
            try {
              resultData = JSON.parse(lines[j].slice(6));
            } catch (e) {
              console.error("Error parsing SSE data:", e);
            }
            break;
          }
        }
        break;
      }
      if (lines[i].startsWith('event: error')) {
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].startsWith('data: ')) {
            const errData = lines[j].slice(6);
            console.error("Gradio error:", errData);
            return new Response(
              JSON.stringify({ error: "Model trả về lỗi, vui lòng thử lại" }),
              { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
        return new Response(
          JSON.stringify({ error: "Model trả về lỗi không xác định" }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    if (!resultData || !resultData[0]) {
      console.error("No result data. Full SSE:", sseText);
      return new Response(
        JSON.stringify({ error: "Không nhận được kết quả từ model. Model có thể đang bận, vui lòng thử lại." }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const [description, labelData, heartLungsImg, pneumoniaImg, pneumothoraxImg] = resultData;

    const resolveUrl = (img: any): string | null => {
      if (!img) return null;
      // Prefer path-based URL (no /g/ prefix which may return HTML redirects)
      if (img.path) return `${GRADIO_BASE}/gradio_api/file=${img.path}`;
      if (img.url) {
        // Fix /g/ prefix URLs
        const url = img.url as string;
        if (url.includes('/g/gradio_api/')) {
          return url.replace('/g/gradio_api/', '/gradio_api/');
        }
        return url;
      }
      return null;
    };

    // Download heatmap images and convert to base64 data URLs
    function uint8ArrayToBase64(bytes: Uint8Array): string {
      let binary = '';
      const chunkSize = 8192;
      for (let i = 0; i < bytes.length; i += chunkSize) {
        const chunk = bytes.subarray(i, i + chunkSize);
        for (let j = 0; j < chunk.length; j++) {
          binary += String.fromCharCode(chunk[j]);
        }
      }
      return btoa(binary);
    }

    async function fetchAsDataUrl(img: any): Promise<string | null> {
      const url = resolveUrl(img);
      if (!url) return null;
      try {
        console.log("Fetching heatmap:", url.substring(0, 120));
        const resp = await fetch(url);
        const contentType = resp.headers.get("content-type") || "image/webp";
        console.log("Heatmap response status:", resp.status, "content-type:", contentType);
        if (!resp.ok || contentType.includes("text/html")) {
          console.error("Failed to fetch heatmap (not an image):", resp.status, contentType);
          // Return the original URL for the browser to try directly
          return url;
        }
        const buffer = await resp.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const base64 = uint8ArrayToBase64(bytes);
        console.log("Heatmap converted, size:", bytes.length, "base64 length:", base64.length);
        return `data:${contentType};base64,${base64}`;
      } catch (e) {
        console.error("Error fetching heatmap:", e);
        return null;
      }
    }

    const [heartLungsData, pneumoniaData, pneumothoraxData] = await Promise.all([
      fetchAsDataUrl(heartLungsImg),
      fetchAsDataUrl(pneumoniaImg),
      fetchAsDataUrl(pneumothoraxImg),
    ]);

    const result = {
      success: true,
      description: description || "",
      classification: labelData || null,
      heatmaps: {
        heartLungs: heartLungsData,
        pneumonia: pneumoniaData,
        pneumothorax: pneumothoraxData,
      }
    };

    console.log("GradCAM success:", JSON.stringify({
      hasDescription: !!result.description,
      classification: result.classification?.label,
      heatmaps: {
        heartLungs: !!result.heatmaps.heartLungs,
        pneumonia: !!result.heatmaps.pneumonia,
        pneumothorax: !!result.heatmaps.pneumothorax,
      }
    }));

    return new Response(
      JSON.stringify(result),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Error in gradcam-xray:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Lỗi không xác định" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
