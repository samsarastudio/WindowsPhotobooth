// Same-origin proxy; this file contains no browser-visible secrets.
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const brand = "__BRAND__";
const allowed = new Set([
  "widget.js",
  "widget.css",
  "chat.html",
  "chat.js",
  "chat.css",
  "config",
  "history",
  "message",
  "lead",
]);
async function handle(request: Request) {
  const url = new URL(request.url);
  const part = url.pathname.replace(/^\/assistant\//, "");
  if (!allowed.has(part)) return new Response(null, { status: 404 });
  const key = process.env.ASSISTANT_PROXY_KEY;
  if (!key)
    return Response.json(
      {
        error:
          "Assistant is not configured. Please contact hello@inmomentservices.com.",
      },
      { status: 503 },
    );
  if (request.method !== "GET") {
    const expected = process.env.ASSISTANT_PUBLIC_ORIGIN;
    if (
      !expected ||
      request.headers.get("origin") !== new URL(expected).origin ||
      request.headers.get("sec-fetch-site") === "cross-site" ||
      request.headers.get("x-chat-request") !== "1"
    )
      return Response.json(
        { error: "Open chat on this website." },
        { status: 403 },
      );
  }
  try {
    let body: string | undefined;
    if (request.method !== "GET") {
      const reader = request.body?.getReader();
      const chunks: Uint8Array[] = [];
      let bytes = 0;
      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.length;
          if (bytes > 12000) {
            await reader.cancel();
            return new Response(null, { status: 413 });
          }
          chunks.push(value);
        }
      }
      body = Buffer.concat(chunks).toString("utf8");
    }
    const base = new URL(process.env.ASSISTANT_URL || "http://127.0.0.1:3046");
    if (!["localhost", "127.0.0.1", "[::1]"].includes(base.hostname))
      throw new Error("Assistant must run locally.");
    const response = await fetch(new URL("/" + part, base), {
      method: request.method,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        "X-Assistant-Key": key,
        "X-Assistant-Brand": brand,
        "X-Assistant-Client": request.headers.get("cf-connecting-ip") || brand,
        "X-Chat-Request": request.headers.get("x-chat-request") || "",
        Cookie: request.headers.get("cookie") || "",
      },
    });
    const headers = new Headers({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    for (const h of [
      "content-type",
      "set-cookie",
      "content-security-policy",
      "referrer-policy",
    ]) {
      const v = response.headers.get(h);
      if (v) headers.set(h, v);
    }
    return new Response(await response.arrayBuffer(), {
      status: response.status,
      headers,
    });
  } catch {
    return Response.json(
      {
        error:
          "Chat is temporarily unavailable. Please contact hello@inmomentservices.com.",
      },
      { status: 503 },
    );
  }
}
export const GET = handle;
export const POST = handle;
export const DELETE = handle;
