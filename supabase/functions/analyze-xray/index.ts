import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { imageBase64, patientId } = await req.json();
    
    if (!imageBase64) {
      return new Response(
        JSON.stringify({ error: "Vui lòng cung cấp hình ảnh X-Ray" }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');
    if (!LOVABLE_API_KEY) {
      console.error("LOVABLE_API_KEY is not configured");
      return new Response(
        JSON.stringify({ error: "API key not configured" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log("Analyzing X-Ray image for patient:", patientId);

    const systemPrompt = `Bạn là một AI chuyên gia về chẩn đoán hình ảnh y khoa, đặc biệt là phân tích ảnh X-Ray. 
Hãy phân tích hình ảnh X-Ray được cung cấp và đưa ra báo cáo chẩn đoán chuyên nghiệp.

QUAN TRỌNG: Luôn trả về kết quả dưới dạng JSON với cấu trúc sau:
{
  "findings": ["Mô tả chi tiết từng phát hiện trên phim X-Ray"],
  "conclusion": "Kết luận tổng quan về tình trạng",
  "recommendation": "Đề xuất cho bác sĩ và bệnh nhân",
  "severity": "normal | mild | moderate | severe",
  "anatomical_region": "Vùng giải phẫu được chụp",
  "technical_quality": "Chất lượng kỹ thuật của phim"
}

Hãy phân tích chuyên nghiệp, chi tiết và chính xác như một bác sĩ chẩn đoán hình ảnh thực thụ.`;

    const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${LOVABLE_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Phân tích hình ảnh X-Ray này cho bệnh nhân ${patientId || 'không xác định'}. Trả về kết quả dưới dạng JSON.`
              },
              {
                type: "image_url",
                image_url: {
                  url: imageBase64.startsWith('data:') ? imageBase64 : `data:image/png;base64,${imageBase64}`
                }
              }
            ]
          }
        ],
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        console.error("Rate limit exceeded");
        return new Response(
          JSON.stringify({ error: "Hệ thống đang bận, vui lòng thử lại sau." }),
          { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      if (response.status === 402) {
        console.error("Payment required");
        return new Response(
          JSON.stringify({ error: "Cần nạp thêm credit để sử dụng tính năng AI." }),
          { status: 402, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(
        JSON.stringify({ error: "Lỗi khi phân tích hình ảnh" }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await response.json();
    const aiResponse = data.choices?.[0]?.message?.content;

    console.log("AI Response received:", aiResponse?.substring(0, 200));

    // Parse the JSON response from AI
    let analysisResult;
    try {
      // Try to extract JSON from the response
      const jsonMatch = aiResponse.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        analysisResult = JSON.parse(jsonMatch[0]);
      } else {
        // If no JSON found, create a structured response from text
        analysisResult = {
          findings: [aiResponse],
          conclusion: "Phân tích đã hoàn tất. Vui lòng xem chi tiết bên dưới.",
          recommendation: "Tham khảo ý kiến bác sĩ chuyên khoa.",
          severity: "normal",
          anatomical_region: "X-Ray",
          technical_quality: "Đạt yêu cầu"
        };
      }
    } catch (parseError) {
      console.error("Error parsing AI response:", parseError);
      analysisResult = {
        findings: [aiResponse || "Không thể phân tích hình ảnh này."],
        conclusion: "Cần kiểm tra lại hình ảnh.",
        recommendation: "Vui lòng tải lên hình ảnh X-Ray rõ ràng hơn.",
        severity: "normal",
        anatomical_region: "Không xác định",
        technical_quality: "Cần cải thiện"
      };
    }

    return new Response(
      JSON.stringify({
        success: true,
        patientId: patientId || `BN-${Date.now()}`,
        date: new Date().toISOString(),
        ...analysisResult
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error("Error in analyze-xray function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Lỗi không xác định" }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
