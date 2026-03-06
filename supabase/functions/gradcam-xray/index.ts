import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const GRADIO_API_URL = "https://ianpan-chest-x-ray-ai.hf.space/gradio_api/call";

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

    console.log("Calling Gradio API for GradCAM analysis...");

    // Step 1: Submit the prediction request
    const submitResponse = await fetch(`${GRADIO_API_URL}/predict`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        data: [{
          url: imageBase64.startsWith('data:') ? imageBase64 : `data:image/png;base64,${imageBase64}`,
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
      console.error("No event_id returned from Gradio");
      return new Response(
        JSON.stringify({ error: "Không nhận được phản hồi từ model" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Gradio event_id:", eventId);

    // Step 2: Poll for the result using SSE endpoint
    const resultResponse = await fetch(`${GRADIO_API_URL}/predict/${eventId}`, {
      method: "GET",
      headers: { "Accept": "text/event-stream" },
    });

    if (!resultResponse.ok) {
      console.error("Gradio result error:", resultResponse.status);
      return new Response(
        JSON.stringify({ error: "Lỗi khi nhận kết quả từ model GradCAM" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const sseText = await resultResponse.text();
    console.log("SSE response length:", sseText.length);

    // Parse SSE events to find the "complete" event with data
    let resultData = null;
    const lines = sseText.split('\n');
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].startsWith('event: complete')) {
        // Next "data:" line has the JSON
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
      // Check for error events
      if (lines[i].startsWith('event: error')) {
        for (let j = i + 1; j < lines.length; j++) {
          if (lines[j].startsWith('data: ')) {
            console.error("Gradio error event:", lines[j].slice(6));
            break;
          }
        }
        return new Response(
          JSON.stringify({ error: "Model GradCAM trả về lỗi" }),
          { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
    }

    if (!resultData || !resultData[0]) {
      console.error("No result data found in SSE response");
      return new Response(
        JSON.stringify({ error: "Không nhận được kết quả từ model" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // resultData is an array: [text, label_data, heart_lungs_image, pneumonia_image, pneumothorax_image]
    const [description, labelData, heartLungsImg, pneumoniaImg, pneumothoraxImg] = resultData;

    // Convert Gradio file URLs to full URLs
    const baseUrl = "https://ianpan-chest-x-ray-ai.hf.space/gradio_api";
    const resolveUrl = (img: any) => {
      if (!img) return null;
      if (img.url) return img.url;
      if (img.path) return `${baseUrl}/file=${img.path}`;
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

    console.log("GradCAM result:", JSON.stringify({
      description: result.description?.substring(0, 100),
      classification: result.classification,
      hasHeatmaps: {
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
    console.error("Error in gradcam-xray function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Lỗi không xác định" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
