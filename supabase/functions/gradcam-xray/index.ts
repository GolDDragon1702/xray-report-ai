import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const GRADIO_BASE = "https://ianpan-chest-x-ray-ai.hf.space";
const GRADIO_API_URL = `${GRADIO_BASE}/gradio_api/call`;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64 } = await req.json();

    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: "Vui lòng cung cấp hình ảnh X-Ray" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Step 1: Uploading image to Gradio...");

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

    // Convert base64 to binary
    const binaryStr = atob(rawBase64);
    const bytes = new Uint8Array(binaryStr.length);
    for (let i = 0; i < binaryStr.length; i++) {
      bytes[i] = binaryStr.charCodeAt(i);
    }

    // Upload file to Gradio
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const formData = new FormData();
    formData.append('files', new Blob([bytes], { type: mimeType }), `xray.${ext}`);

    const uploadResponse = await fetch(`${GRADIO_BASE}/gradio_api/upload`, {
      method: "POST",
      body: formData,
    });

    if (!uploadResponse.ok) {
      const errText = await uploadResponse.text();
      console.error("Upload error:", uploadResponse.status, errText);
      return new Response(
        JSON.stringify({ error: "Lỗi khi upload ảnh lên model" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const uploadedFiles = await uploadResponse.json();
    console.log("Uploaded files:", JSON.stringify(uploadedFiles));

    if (!uploadedFiles || !uploadedFiles[0]) {
      return new Response(
        JSON.stringify({ error: "Upload không trả về đường dẫn file" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const filePath = uploadedFiles[0];

    // Step 2: Submit prediction with uploaded file path
    console.log("Step 2: Submitting prediction...");
    const submitResponse = await fetch(`${GRADIO_API_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [{
          path: filePath,
          meta: { _type: "gradio.FileData" }
        }]
      }),
    });

    if (!submitResponse.ok) {
      const errText = await submitResponse.text();
      console.error("Gradio submit error:", submitResponse.status, errText);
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

    // Step 3: Poll for result via SSE
    const resultResponse = await fetch(`${GRADIO_API_URL}/predict/${eventId}`, {
      method: "GET",
      headers: { "Accept": "text/event-stream" },
    });

    if (!resultResponse.ok) {
      console.error("Result error:", resultResponse.status);
      return new Response(
        JSON.stringify({ error: "Lỗi khi nhận kết quả từ model GradCAM" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const sseText = await resultResponse.text();
    console.log("SSE response length:", sseText.length);
    console.log("SSE content:", sseText.substring(0, 500));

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
            console.error("Gradio error event:", errData);
            return new Response(
              JSON.stringify({ error: "Model GradCAM trả về lỗi: " + errData }),
              { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
            );
          }
        }
        return new Response(
          JSON.stringify({ error: "Model GradCAM trả về lỗi không xác định" }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    if (!resultData || !resultData[0]) {
      console.error("No result data in SSE. Full SSE:", sseText);
      return new Response(
        JSON.stringify({ error: "Không nhận được kết quả từ model" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const [description, labelData, heartLungsImg, pneumoniaImg, pneumothoraxImg] = resultData;

    const resolveUrl = (img: any) => {
      if (!img) return null;
      if (img.url) return img.url;
      if (img.path) return `${GRADIO_BASE}/gradio_api/file=${img.path}`;
      return null;
    };

    const result = {
      success: true,
      description: description || "",
      classification: labelData || null,
      heatmaps: {
        heartLungs: resolveUrl(heartLungsImg),
        pneumonia: resolveUrl(pneumoniaImg),
        pneumothorax: resolveUrl(pneumothoraxImg),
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
