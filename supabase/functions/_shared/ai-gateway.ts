import { HttpError } from "./http.ts";

const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/chat/completions";

/** Override with the AI_MODEL secret to try another gateway model without a code change. */
export const DEFAULT_MODEL = "google/gemini-3.8-flash";

type ContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string | ContentPart[];
}

/** A function tool the model is forced to call, so its answer follows a JSON schema. */
export interface OutputTool {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

interface Completion {
  choices?: {
    message?: {
      content?: string | null;
      tool_calls?: { function?: { name?: string; arguments?: string } }[];
    };
  }[];
}

async function callGateway(payload: Record<string, unknown>): Promise<Response> {
  const apiKey = Deno.env.get("LOVABLE_API_KEY");
  if (!apiKey) throw new HttpError(500, "Chưa cấu hình LOVABLE_API_KEY");

  const response = await fetch(GATEWAY_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: Deno.env.get("AI_MODEL") || DEFAULT_MODEL, ...payload }),
  });
  if (response.ok) return response;

  console.error("AI gateway error:", response.status, await response.text());
  if (response.status === 429) throw new HttpError(429, "Hệ thống đang bận, vui lòng thử lại sau.");
  if (response.status === 402) throw new HttpError(402, "Cần nạp thêm credit để sử dụng tính năng AI.");
  throw new HttpError(502, "Lỗi kết nối đến mô hình AI.");
}

/** Returns the raw server-sent event stream of a chat reply. */
export async function streamChat(messages: ChatMessage[]): Promise<ReadableStream<Uint8Array> | null> {
  return (await callGateway({ messages, stream: true })).body;
}

/** Reads the forced tool call, or a JSON object in plain text for models that ignore tool_choice. */
export function extractStructuredOutput(completion: Completion): unknown {
  const message = completion.choices?.[0]?.message;
  const raw = message?.tool_calls?.[0]?.function?.arguments
    ?? message?.content?.match(/\{[\s\S]*\}/)?.[0];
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
  tool: OutputTool,
  parse: (raw: unknown) => T | null,
): Promise<T> {
  for (let attempt = 1; attempt <= 2; attempt++) {
    const response = await callGateway({
      messages,
      tools: [{ type: "function", function: tool }],
      tool_choice: { type: "function", function: { name: tool.name } },
    });
    const result = parse(extractStructuredOutput(await response.json()));
    if (result !== null) return result;
    console.error(`${tool.name}: unusable model output, attempt ${attempt}`);
  }
  throw new HttpError(502, "AI trả về kết quả không hợp lệ. Vui lòng thử lại.");
}
