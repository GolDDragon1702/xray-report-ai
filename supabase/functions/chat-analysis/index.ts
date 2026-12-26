import { type ChatMessage, streamChat } from "../_shared/ai-gateway.ts";
import { createHandler, eventStreamResponse, HttpError } from "../_shared/http.ts";

interface AnalysisContext {
  patientId?: string;
  date?: string;
  result?: unknown;
}

function describeContext(context?: AnalysisContext): string {
  if (!context) return "Chưa có kết quả phân tích nào.";
  return `THÔNG TIN PHÂN TÍCH HIỆN TẠI:
- Mã bệnh nhân: ${context.patientId || "Chưa có"}
- Ngày phân tích: ${context.date || new Date().toLocaleDateString("vi-VN")}

KẾT QUẢ PHÂN TÍCH:
${JSON.stringify(context.result, null, 2)}`;
}

const buildSystemPrompt = (context?: AnalysisContext): string =>
  `Bạn là trợ lý AI chuyên về phân tích hình ảnh X-quang y tế. Bạn đang hỗ trợ bác sĩ với kết quả phân tích X-quang.

${describeContext(context)}

NHIỆM VỤ CỦA BẠN:
1. Trả lời các câu hỏi của bác sĩ về kết quả phân tích
2. Giải thích chi tiết các phát hiện nếu được yêu cầu
3. Đề xuất các bước tiếp theo hoặc xét nghiệm bổ sung nếu cần
4. Hỗ trợ định dạng báo cáo theo yêu cầu của bác sĩ

GIỚI HẠN:
- Bạn chỉ có kết quả phân tích ở trên, không xem được ảnh. Không thêm phát hiện mới ngoài kết quả này.
- Nếu câu hỏi cần xem lại ảnh hoặc cần thông tin chưa có, hãy nói rõ điều đó.
- Phân biệt kết quả phân tích với kiến thức y khoa chung.

Khi bác sĩ yêu cầu xuất báo cáo theo định dạng cụ thể, hãy cung cấp nội dung đã được định dạng phù hợp.

Luôn trả lời bằng tiếng Việt, chuyên nghiệp và dễ hiểu.`;

/** Keeps only user and assistant turns, so a caller cannot add system messages. */
function parseMessages(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m) => (m?.role === "user" || m?.role === "assistant") && typeof m.content === "string")
    .map(({ role, content }) => ({ role, content }));
}

Deno.serve(createHandler("chat-analysis", async ({ messages, analysisContext }) => {
  const history = parseMessages(messages);
  if (history.length === 0) throw new HttpError(400, "Vui lòng nhập câu hỏi");

  return eventStreamResponse(
    await streamChat([
      { role: "system", content: buildSystemPrompt(analysisContext as AnalysisContext | undefined) },
      ...history,
    ]),
  );
}));
