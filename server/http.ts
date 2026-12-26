/** An error whose message is safe to show to the user. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
    this.name = "HttpError";
  }
}

export function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

export function eventStreamResponse(body: ReadableStream<Uint8Array> | null): Response {
  return new Response(body, {
    headers: { "Content-Type": "text/event-stream" },
  });
}

export type RouteHandler = (body: Record<string, unknown>) => Promise<Response>;

/** Parses the JSON body and turns errors into responses. Only HttpError messages reach the client. */
export async function handleJson(request: Request, handler: RouteHandler): Promise<Response> {
  try {
    if (request.method !== "POST") throw new HttpError(405, "Chỉ hỗ trợ phương thức POST");
    const body = await request.json().catch(() => null);
    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      throw new HttpError(400, "Dữ liệu gửi lên không hợp lệ");
    }
    return await handler(body);
  } catch (error) {
    console.error(new URL(request.url).pathname, error);
    return error instanceof HttpError
      ? jsonResponse({ error: error.message }, error.status)
      : jsonResponse({ error: "Lỗi không xác định, vui lòng thử lại." }, 500);
  }
}
