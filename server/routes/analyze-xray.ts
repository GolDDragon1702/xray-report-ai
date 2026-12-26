import { generateStructured } from "../llm.js";
import { HttpError, jsonResponse, type RouteHandler } from "../http.js";
import { parseXRayAnalysis, REPORT_SCHEMA, SYSTEM_PROMPT } from "../xray-report.js";

export const analyzeXray: RouteHandler = async ({ imageBase64, patientId }) => {
  if (typeof imageBase64 !== "string" || !imageBase64) {
    throw new HttpError(400, "Vui lòng cung cấp hình ảnh X-Ray");
  }
  const imageUrl = imageBase64.startsWith("data:") ? imageBase64 : `data:image/png;base64,${imageBase64}`;

  // The patient ID is deliberately not sent to the model: it does not help the reading.
  const { value: analysis, model } = await generateStructured(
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
    REPORT_SCHEMA,
    parseXRayAnalysis,
  );

  if (analysis.image_type === "not_xray") {
    throw new HttpError(422, "Ảnh này không phải phim X-quang. Vui lòng chọn ảnh khác.");
  }

  return jsonResponse({
    success: true,
    patientId: patientId || `BN-${Date.now()}`,
    date: new Date().toISOString(),
    model,
    ...analysis,
  });
};
