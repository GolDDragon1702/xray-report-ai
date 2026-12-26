import { dataUrlToBlob, fetchAsDataUrl, predict } from "../gradio.js";
import { HttpError, jsonResponse, type RouteHandler } from "../http.js";

export const gradcamXray: RouteHandler = async ({ imageBase64 }) => {
  if (typeof imageBase64 !== "string" || !imageBase64) {
    throw new HttpError(400, "Vui lòng cung cấp hình ảnh X-Ray");
  }

  const { overlays, scores } = await predict(dataUrlToBlob(imageBase64));
  const [heartLungs, pneumonia, pneumothorax] = await Promise.all(
    ["Heart and lungs", "Lung opacity", "Pneumothorax"].map((caption) => fetchAsDataUrl(overlays.get(caption))),
  );

  return jsonResponse({
    success: true,
    scores: {
      opacity: scores["Lung opacity"] ?? null,
      pneumothorax: scores["Pneumothorax"] ?? null,
    },
    heatmaps: { heartLungs, pneumonia, pneumothorax },
  });
};
