export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

/** Text added by one line of an OpenAI-style event stream, or "" for any other line. */
function parseDelta(line: string): string {
  if (!line.startsWith("data:")) return "";
  const payload = line.slice(5).trim();
  if (!payload || payload === "[DONE]") return "";
  try {
    return JSON.parse(payload).choices?.[0]?.delta?.content ?? "";
  } catch {
    return "";
  }
}

/** Yields the text pieces of a streamed chat completion as they arrive. */
export async function* readChatStream(body: ReadableStream<Uint8Array>): AsyncGenerator<string> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

    const lines = buffer.split("\n");
    buffer = done ? "" : lines.pop() ?? "";
    for (const line of lines) {
      const delta = parseDelta(line);
      if (delta) yield delta;
    }
    if (done) return;
  }
}
