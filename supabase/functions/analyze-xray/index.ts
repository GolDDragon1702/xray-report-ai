import { generateStructured } from "../_shared/ai-gateway.ts";
import { createHandler, HttpError, jsonResponse } from "../_shared/http.ts";
import { parseXRayAnalysis, REPORT_TOOL, SYSTEM_PROMPT } from "../_shared/xray-report.ts";

Deno.serve(createHandler("analyze-xray", async ({ imageBase64, patientId }) => {
  if (typeof imageBase64 !== "string" || !imageBase64) {
    throw new HttpError(400, "Vui lòng cung cấp hình ảnh X-Ray");
  }
  const imageUrl = imageBase64.startsWith("data:") ? imageBase64 : `data:image/png;base64,${imageBase64}`;

  // The patient ID is deliberately not sent to the model: it does not help the reading.
  const analysis = await generateStructured(
    [
      { role: "system", content: SYSTEM_PROMPT },
      {
        role: "user",
        content: [
          { type: "text", text: "Đọc phim X-quang này và nộp kết quả." },
          { type: "image_url", image_url: { url: imageUrl } },
        ],
      },
    ],
    REPORT_TOOL,
    parseXRayAnalysis,
  );

  if (analysis.image_type === "not_xray") {
    throw new HttpError(422, "Ảnh này không phải phim X-quang. Vui lòng chọn ảnh khác.");
  }

  return jsonResponse({
    success: true,
    patientId: patientId || `BN-${Date.now()}`,
    date: new Date().toISOString(),
    ...analysis,
  });
}));
