import { Buffer } from "node:buffer";
import { HttpError } from "./http.ts";

const SPACE_URL = "https://ianpan-chest-x-ray-ai.hf.space";
const API_URL = `${SPACE_URL}/gradio_api`;
const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 2000;

export interface GradioFile {
  path?: string;
  url?: string;
}

export interface Prediction {
  /** Overlay images keyed by the caption the Space gives them, such as "Lung opacity". */
  overlays: Map<string, GradioFile>;
  /** Classifier scores from 0 to 1, keyed by finding. */
  scores: Record<string, number>;
}

export type GradioEvent =
  | { type: "complete"; data: unknown[] }
  | { type: "error" }
  | { type: "pending" };

export function dataUrlToBlob(input: string): Blob {
  const comma = input.indexOf(",");
  const type = input.match(/^data:([^;,]+)/)?.[1] ?? "image/png";
  const bytes = Buffer.from(input.slice(comma + 1), "base64");
  if (bytes.length === 0) throw new HttpError(400, "Dữ liệu ảnh không hợp lệ");
  return new Blob([bytes], { type });
}

export const bytesToBase64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString("base64");

/** Finds the final event in a Gradio server-sent event stream. */
export function parseGradioEvents(sse: string): GradioEvent {
  for (const block of sse.split(/\r?\n\r?\n/)) {
    const event = block.match(/^event: (.+)$/m)?.[1].trim();
    if (event === "error") return { type: "error" };
    if (event !== "complete") continue;
    try {
      const data = JSON.parse(block.match(/^data: (.+)$/m)?.[1] ?? "");
      if (Array.isArray(data)) return { type: "complete", data };
    } catch {
      // A truncated payload is treated like a stream that has not finished.
    }
  }
  return { type: "pending" };
}

async function upload(image: Blob): Promise<string> {
  const form = new FormData();
  form.append("files", image, image.type.includes("png") ? "xray.png" : "xray.jpg");
  const response = await fetch(`${API_URL}/upload`, { method: "POST", body: form });
  const path = response.ok ? (await response.json())?.[0] : null;
  if (!path) throw new HttpError(502, "Lỗi upload ảnh lên model");
  return path;
}

/**
 * Inputs of the Space's predict endpoint, in order. The lines and tubes model is
 * not selected, so its settings only repeat the Space's defaults.
 */
const predictInputs = (path: string) => [
  { path, meta: { _type: "gradio.FileData" } },
  null, // DICOM file
  ["Basic", "Opacity", "Pneumothorax"],
  "balanced",
  5,
  3,
  3,
  3,
  false,
];

async function submit(path: string): Promise<string> {
  const response = await fetch(`${API_URL}/call/predict`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ data: predictInputs(path) }),
  });
  const eventId = response.ok ? (await response.json()).event_id : null;
  if (!eventId) throw new HttpError(502, "Lỗi khi gửi ảnh đến model GradCAM");
  return eventId;
}

async function waitForResult(eventId: string): Promise<unknown[]> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    if (attempt > 1) await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));

    const response = await fetch(`${API_URL}/call/predict/${eventId}`, {
      headers: { Accept: "text/event-stream" },
    });
    const text = await response.text();
    if (!response.ok) {
      console.error("Gradio result error:", response.status);
      continue;
    }
    const event = parseGradioEvents(text);
    if (event.type === "complete") return event.data;
    if (event.type === "error") throw new HttpError(502, "Model trả về lỗi, vui lòng thử lại");
  }
  throw new HttpError(504, "Không nhận được kết quả từ model. Model có thể đang bận, vui lòng thử lại.");
}

/**
 * Picks the gallery and the JSON summary out of the outputs by shape, not by position.
 * Throws when neither is there: the Space has changed its interface before.
 */
export function parsePrediction(outputs: unknown[]): Prediction {
  const gallery = outputs.find(Array.isArray) as { image?: GradioFile; caption?: string }[] | undefined;
  const summary = outputs.find((o) => typeof o === "object" && o !== null && !Array.isArray(o)) as
    | Record<"opacity" | "pneumothorax", Record<string, number> | undefined>
    | undefined;
  if (!gallery?.length || !summary) throw new HttpError(502, "Model phân đoạn trả về định dạng không hỗ trợ");

  return {
    overlays: new Map(gallery.flatMap(({ image, caption }) => (image && caption ? [[caption, image]] : []))),
    scores: { ...summary.opacity, ...summary.pneumothorax },
  };
}

/** Runs the segmentation models of the Space on one image. */
export async function predict(image: Blob): Promise<Prediction> {
  return parsePrediction(await waitForResult(await submit(await upload(image))));
}

/** Prefers the path: the `/g/` URLs that Gradio returns can redirect to an HTML page. */
export function resolveFileUrl(file: GradioFile | null | undefined): string | null {
  if (file?.path) return `${API_URL}/file=${file.path}`;
  return file?.url?.replace("/g/gradio_api/", "/gradio_api/") ?? null;
}

/** Inlines an output image. Falls back to its URL, which the browser can try itself. */
export async function fetchAsDataUrl(file: GradioFile | null | undefined): Promise<string | null> {
  const url = resolveFileUrl(file);
  if (!url) return null;
  try {
    const response = await fetch(url);
    const type = response.headers.get("content-type") ?? "image/webp";
    if (!response.ok || type.includes("text/html")) return url;
    return `data:${type};base64,${bytesToBase64(new Uint8Array(await response.arrayBuffer()))}`;
  } catch (error) {
    console.error("Heatmap download failed:", error);
    return null;
  }
}
