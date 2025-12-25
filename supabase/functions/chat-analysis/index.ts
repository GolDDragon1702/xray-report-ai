import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { messages, analysisContext } = await req.json();
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    const systemPrompt = `Bạn là trợ lý AI chuyên về phân tích hình ảnh X-quang y tế. Bạn đang hỗ trợ bác sĩ với kết quả phân tích X-quang.

${analysisContext ? `
THÔNG TIN PHÂN TÍCH HIỆN TẠI:
- Mã bệnh nhân: ${analysisContext.patientId || 'Chưa có'}
- Ngày phân tích: ${analysisContext.date || new Date().toLocaleDateString('vi-VN')}

KẾT QUẢ PHÂN TÍCH:
${JSON.stringify(analysisContext.result, null, 2)}
` : 'Chưa có kết quả phân tích nào.'}

NHIỆM VỤ CỦA BẠN:
1. Trả lời các câu hỏi của bác sĩ về kết quả phân tích
2. Giải thích chi tiết các phát hiện nếu được yêu cầu
3. Đề xuất các bước tiếp theo hoặc xét nghiệm bổ sung nếu cần
4. Hỗ trợ định dạng báo cáo theo yêu cầu của bác sĩ
5. Cung cấp thông tin y khoa chính xác và chuyên nghiệp

Khi bác sĩ yêu cầu xuất báo cáo theo định dạng cụ thể, hãy cung cấp nội dung đã được định dạng phù hợp.

Luôn trả lời bằng tiếng Việt, chuyên nghiệp và dễ hiểu.`;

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
          ...messages,
        ],
        stream: true,
      }),
    });

    if (!response.ok) {
      if (response.status === 429) {
        return new Response(JSON.stringify({ error: "Quá nhiều yêu cầu, vui lòng thử lại sau." }), {
          status: 429,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ error: "Cần nạp thêm credits để tiếp tục sử dụng." }), {
          status: 402,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const errorText = await response.text();
      console.error("AI gateway error:", response.status, errorText);
      return new Response(JSON.stringify({ error: "Lỗi kết nối AI" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(response.body, {
      headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
    });
  } catch (error) {
    console.error("Chat analysis error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
