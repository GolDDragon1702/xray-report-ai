import { HttpError } from "./http.js";

/**
 * Any provider with an OpenAI-compatible chat API works. AI_BASE_URL switches the
 * provider, and AI_MODEL the models, as a comma-separated list.
 */
const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";

/**
 * Tried in order. Google often answers 503 when one model is overloaded,
 * and each model has its own capacity and quota.
 */
const DEFAULT_MODELS = "gemini-helium,gemini-3.8-flash,gemini-4-hydrogen";

/** How long a model may take to start answering before the next one is tried. */
const ATTEMPT_TIMEOUT_MS = 50_000;

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

/** The JSON schema that the model's answer must follow. */
export interface OutputSchema {
  name: string;
  schema: Record<string, unknown>;
}

interface Completion {
  choices?: { message?: { content?: string | null } }[];
}

/** Busy, out of quota, not offered to this key, or timed out: another model may still answer. */
const canFallBack = (status: number) => status === 404 || status === 408 || status === 429 || status >= 500;

/** One request to one model. Returns a 504 response when it does not start answering in time. */
async function request(url: string, apiKey: string, payload: Record<string, unknown>): Promise<Response> {
  // The timer stops once the answer starts, so it never cuts a stream short.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ATTEMPT_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
  } catch (error) {
    return new Response(String(error), { status: controller.signal.aborted ? 504 : 502 });
  } finally {
    clearTimeout(timer);
  }
}

/** Sends the request to each model in turn until one answers. */
async function complete(payload: Record<string, unknown>): Promise<{ response: Response; model: string }> {
  const { AI_API_KEY, AI_BASE_URL, AI_MODEL } = process.env;
  if (!AI_API_KEY) throw new HttpError(500, "Chưa cấu hình AI_API_KEY");

  const url = `${AI_BASE_URL || DEFAULT_BASE_URL}/chat/completions`;
  const statuses: number[] = [];
  for (const model of (AI_MODEL || DEFAULT_MODELS).split(",").map((name) => name.trim())) {
    const response = await request(url, AI_API_KEY, { model, ...payload });
    if (response.ok) return { response, model };

    console.error("AI provider error:", model, response.status, await response.text());
    statuses.push(response.status);
    if (!canFallBack(response.status)) throw new HttpError(502, "Nhà cung cấp AI từ chối yêu cầu. Hãy kiểm tra AI_API_KEY.");
  }
  if (statuses.every((status) => status === 429)) {
    throw new HttpError(429, "Đã hết lượt gọi AI, vui lòng thử lại sau.");
  }
  throw new HttpError(503, "Các mô hình AI đang quá tải, vui lòng thử lại sau ít phút.");
}

/** Returns the raw server-sent event stream of a chat reply. */
export async function streamChat(messages: ChatMessage[]): Promise<ReadableStream<Uint8Array> | null> {
  const { response } = await complete({ messages, stream: true, reasoning_effort: "low" });
  return response.body;
}

/** Reads the JSON object in the answer. Some models wrap it in a Markdown fence. */
export function extractJson(completion: Completion): unknown {
  const raw = completion.choices?.[0]?.message?.content?.match(/\{[\s\S]*\}/)?.[0];
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Asks for structured output and validates it with `parse`, which returns null
 * when the output is unusable. Retries once, then fails: an unusable answer
 * must never be turned into a report.
 */
export async function generateStructured<T>(
  messages: ChatMessage[],
  output: OutputSchema,
  parse: (raw: unknown) => T | null,
  options: { reasoning_effort?: "low" | "medium" | "high" } = {},
): Promise<{ value: T; model: string }> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const { response, model } = await complete({
      messages,
      ...options,
      response_format: { type: "json_schema", json_schema: output },
    });
    const value = parse(extractJson(await response.json()));
    if (value !== null) return { value, model };
    console.error(`${output.name}: unusable model output from ${model}, attempt ${attempt}`);
  }
  throw new HttpError(502, "AI trả về kết quả không hợp lệ. Vui lòng thử lại.");
}
