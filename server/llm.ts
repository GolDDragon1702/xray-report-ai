import { HttpError } from "./http.js";

/**
 * Any provider with an OpenAI-compatible chat API works. AI_BASE_URL and
 * AI_MODEL switch provider and model without a code change.
 */
const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta/openai";
const DEFAULT_MODEL = "gemini-3.8-flash";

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

async function complete(payload: Record<string, unknown>): Promise<Response> {
  const { AI_API_KEY, AI_BASE_URL, AI_MODEL } = process.env;
  if (!AI_API_KEY) throw new HttpError(500, "Chưa cấu hình AI_API_KEY");

  const response = await fetch(`${AI_BASE_URL || DEFAULT_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${AI_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: AI_MODEL || DEFAULT_MODEL, ...payload }),
  });
  if (response.ok) return response;

  console.error("AI provider error:", response.status, await response.text());
  if (response.status === 429) throw new HttpError(429, "Đã hết lượt gọi AI hoặc hệ thống đang bận, vui lòng thử lại sau.");
  throw new HttpError(502, "Lỗi kết nối đến mô hình AI.");
}

/** Returns the raw server-sent event stream of a chat reply. */
export async function streamChat(messages: ChatMessage[]): Promise<ReadableStream<Uint8Array> | null> {
  return (await complete({ messages, stream: true })).body;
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
): Promise<T> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await complete({
      messages,
      response_format: { type: "json_schema", json_schema: output },
    });
    const result = parse(extractJson(await response.json()));
    if (result !== null) return result;
    console.error(`${output.name}: unusable model output, attempt ${attempt}`);
  }
  throw new HttpError(502, "AI trả về kết quả không hợp lệ. Vui lòng thử lại.");
}
