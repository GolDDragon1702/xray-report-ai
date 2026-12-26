import { expect, it } from "vitest";
import { readChatStream } from "@/lib/chat-stream";

it("joins deltas that are split anywhere, including inside a character", async () => {
  const event = (content: string) => `data: ${JSON.stringify({ choices: [{ delta: { content } }] })}\r\n\n`;
  const bytes = new TextEncoder().encode(`: ping\n${event("Tràn ")}${event("dịch")}data: [DONE]\n${event("!").trim()}`);
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      for (const byte of bytes) controller.enqueue(Uint8Array.of(byte));
      controller.close();
    },
  });

  let text = "";
  for await (const delta of readChatStream(body)) text += delta;
  expect(text).toBe("Tràn dịch!");
});
