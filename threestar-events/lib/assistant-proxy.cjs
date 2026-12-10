// Deployable same-origin adapter. Never forward browser-selected brands, keys or URLs.
const allowed = new Set([
  "/widget.js",
  "/widget.css",
  "/chat.html",
  "/chat.js",
  "/chat.css",
  "/config",
  "/history",
  "/message",
  "/lead",
]);
module.exports = async function assistantProxy(
  req,
  res,
  { brand, admin = false, path: target, client, env = process.env } = {},
) {
  const url = new URL(target || req.url, "http://localhost");
  const publicPath = url.pathname.replace(/^\/assistant/, "") || "/";
  const endpoint = admin ? url.pathname : publicPath;
  if (
    (!admin && !allowed.has(endpoint)) ||
    (admin &&
      !/^\/admin\/(profiles|conversations|conversation\/[a-f0-9]{64})$/.test(
        endpoint,
      ))
  ) {
    res.writeHead(404);
    return res.end();
  }
  function error(status, message) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify({ error: message }));
  }
  const key = admin ? env.ASSISTANT_ADMIN_KEY : env.ASSISTANT_PROXY_KEY;
  if (!key)
    return error(
      503,
      "Assistant is not configured. Please contact hello@inmomentservices.com.",
    );
  if (!["GET", "POST", "DELETE"].includes(req.method))
    return error(405, "Method not allowed.");
  if (req.method !== "GET") {
    const expected =
      env.PUBLIC_ORIGIN || env.LIVE_BASE_URL || `http://${req.headers.host}`;
    if (
      req.headers.origin !== new URL(expected).origin ||
      req.headers["sec-fetch-site"] === "cross-site"
    )
      return error(403, "Open this form on the website.");
    if (!admin && req.headers["x-chat-request"] !== "1")
      return error(403, "Open chat on the website.");
  }
  try {
    let body;
    if (req.method !== "GET") {
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 12000) return error(413, "Request too large.");
        chunks.push(chunk);
      }
      body = Buffer.concat(chunks);
    }
    const base = new URL(env.ASSISTANT_URL || "http://127.0.0.1:3046");
    if (!["127.0.0.1", "localhost", "[::1]"].includes(base.hostname))
      throw Error("Assistant must run locally.");
    const response = await fetch(new URL(endpoint + url.search, base), {
      method: req.method,
      signal: AbortSignal.timeout(30000),
      headers: {
        "Content-Type": "application/json",
        "X-Assistant-Key": key,
        "X-Assistant-Brand": brand,
        "X-Assistant-Client": client || req.socket.remoteAddress || "unknown",
        "X-Chat-Request": req.headers["x-chat-request"] || "",
        Cookie: req.headers.cookie || "",
      },
      body,
    });
    const headers = {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    };
    for (const h of [
      "content-type",
      "set-cookie",
      "content-security-policy",
      "referrer-policy",
    ])
      if (response.headers.has(h)) headers[h] = response.headers.get(h);
    if (!admin && endpoint === "/config" && response.ok) {
      const config = await response.json();
      headers["content-type"] = "application/json";
      res.writeHead(response.status, headers);
      return res.end(JSON.stringify({ ...config, autoOpen: false }));
    }
    res.writeHead(response.status, headers);
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch {
    return error(
      503,
      "Chat is temporarily unavailable. Please contact hello@inmomentservices.com.",
    );
  }
};
