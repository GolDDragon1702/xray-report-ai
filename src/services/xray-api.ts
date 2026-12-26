import type { ChatMessage } from "@/lib/chat-stream";
import type { EvaluationResult, GradCAMResult, XRayReport } from "@/types/xray";

/** Calls a backend route. Throws with the message that the backend wrote. */
async function post(route: string, body: Record<string, unknown>): Promise<Response> {
  const response = await fetch(`/api/${route}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (response.ok) return response;
  const details = await response.json().catch(() => null);
  throw new Error(details?.error ?? `Máy chủ trả về lỗi ${response.status}`);
}

const postJson = async <T>(route: string, body: Record<string, unknown>): Promise<T> =>
  (await post(route, body)).json();

export const analyzeXRay = (imageBase64: string, patientId: string) =>
  postJson<XRayReport>("analyze-xray", { imageBase64, patientId });

export const requestGradCAM = (imageBase64: string) => postJson<GradCAMResult>("gradcam-xray", { imageBase64 });

export const evaluateReport = (generatedReport: string, groundTruth: string) =>
  postJson<EvaluationResult>("radgraph-evaluate", { generatedReport, groundTruth });

/** Returns the event stream of the reply. */
export async function askAboutReport(messages: ChatMessage[], report: XRayReport | null) {
  const { body } = await post("chat-analysis", {
    messages,
    analysisContext: {
      patientId: report?.patientId,
      date: new Date().toLocaleDateString("vi-VN"),
      result: report,
    },
  });
  if (!body) throw new Error("Không có phản hồi từ server");
  return body;
}
