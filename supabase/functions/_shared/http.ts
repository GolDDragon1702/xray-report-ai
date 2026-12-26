const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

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
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

export function eventStreamResponse(body: ReadableStream<Uint8Array> | null): Response {
  return new Response(body, {
    headers: { ...corsHeaders, "Content-Type": "text/event-stream" },
  });
}

/**
 * Wraps an edge function with CORS, JSON body parsing and error handling.
 * Only HttpError messages reach the client; anything else is logged and hidden.
 */
export function createHandler(
  name: string,
  handle: (body: Record<string, unknown>) => Promise<Response>,
): (req: Request) => Promise<Response> {
  return async (req) => {
    if (req.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    try {
      const body = await req.json().catch(() => null);
      if (typeof body !== "object" || body === null || Array.isArray(body)) {
        throw new HttpError(400, "Dữ liệu gửi lên không hợp lệ");
      }
      return await handle(body);
    } catch (error) {
      console.error(`[${name}]`, error);
      return error instanceof HttpError
        ? jsonResponse({ error: error.message }, error.status)
        : jsonResponse({ error: "Lỗi không xác định, vui lòng thử lại." }, 500);
    }
  };
}
