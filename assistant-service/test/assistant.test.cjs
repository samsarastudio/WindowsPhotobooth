const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { createAssistant } = require("../server.cjs");
const proxy = require("../proxy.cjs");
const env = {
  ASSISTANT_PROXY_KEY: "public-proxy-test-key-".repeat(3),
  ASSISTANT_ADMIN_KEY: "private-admin-test-key-".repeat(3),
  OPENCLAW_URL: "http://127.0.0.1:18789",
  OPENCLAW_TOKEN: "server-secret",
  OPENCLAW_AGENT: "website",
  OPENCLAW_WEBSITE_AGENT_ISOLATED: "true",
};
test("admin takeover delivers team replies without AI spending and handback retains caps", async (t) => {
  const f = await fixture(t, { env: { ...env, ASSISTANT_SITE_DAILY_REQUESTS: "1" } });
  const first = await f.call("/message", { method: "POST", body: { message: "Hello" } });
  const cookie = first.cookie;
  const list = (await f.call("/admin/conversations", { admin: true })).data;
  const endpoint = "/admin/conversation/" + list.items[0].id;
  const action = body => f.call(endpoint, { admin: true, method: "POST", body });
  assert.equal((await f.call(endpoint, { method: "POST", body: { action: "takeover" } })).status, 403);
  const reply = { action: "reply", message: "Hello from our team", requestId: "test-reply-123456789" };
  assert.equal((await action(reply)).status, 409);
  assert.equal((await action({ action: "takeover" })).data.mode, "human");
  await action({ status: "Contacted", notes: "Private notes" });
  assert.equal((await f.call("/message", { cookie, method: "POST", body: { message: "Can we talk?" } })).data.human, true);
  assert.equal((await action(reply)).status, 200);
  assert.equal((await action(reply)).status, 200);
  const history = (await f.call("/history", { cookie })).data;
  assert.equal(history.mode, "human");
  assert.equal(history.messages.filter(m => m.sender === "team").length, 1);
  assert.equal(history.messages.at(-1).text, reply.message);
  assert.ok(!JSON.stringify(history).includes("Private notes"));
  assert.equal(f.requests.length, 1);
  assert.equal((await f.call("/history", { cookie, brand: "live" })).data.messages.length, 0);
  const stored = JSON.parse(fs.readFileSync(path.join(f.dir, "conversations", list.items[0].id + ".json")));
  assert.equal(stored.mode, "human");
  assert.equal((await action({ action: "handback" })).data.mode, "ai");
  assert.equal((await f.call("/message", { cookie, method: "POST", body: { message: "Again" } })).data.paused, true);
  assert.equal(f.requests.length, 1);
});
test("handback resumes AI with team conversation context", async (t) => {
  const f = await fixture(t);
  const seed = await f.call("/history", { method: "POST", body: { name: "Guest" } });
  const inbox = (await f.call("/admin/conversations", { admin: true })).data;
  const endpoint = "/admin/conversation/" + inbox.items[0].id;
  const action = body => f.call(endpoint, { admin: true, method: "POST", body });
  await action({ action: "takeover" });
  await action({ action: "reply", message: "We discussed a June event", requestId: "team-reply-context-001" });
  await action({ action: "handback" });
  const result = await f.call("/message", { cookie: seed.cookie, method: "POST", body: { message: "What next?" } });
  assert.equal(result.status, 200);
  assert.equal(f.requests.length, 1);
  assert.ok(f.requests[0].messages.some(m => m.content === "We discussed a June event"));
});
test("usage is private, separated by brand, date-filtered and durable after deletion and restart", async (t) => {
  let now = Date.parse("2026-12-06T12:00:00Z"), count = 0;
  const f = await fixture(t, { clock: () => now, fetch: async () => {
    count++;
    if (count === 4) throw Error("Gateway timeout");
    const usage = count === 1 ? { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 }
      : count === 2 ? { input_tokens: 40, output_tokens: 10 }
      : count === 5 ? { prompt_tokens: -1, completion_tokens: 20 }
      : undefined;
    return Response.json({ usage, choices: [{ message: { content: count === 2 ? "malformed" : '{"reply":"Hello","handoff":false}' } }] });
  }});
  assert.equal((await f.call("/admin/usage")).status, 403);
  assert.equal((await f.call("/admin/usage?days=invalid", { admin: true })).status, 400);
  const first = await f.call("/message", { method: "POST", body: { message: "hello" } });
  await f.call("/history", { method: "DELETE", cookie: first.cookie });
  await f.call("/message", { brand: "live", method: "POST", body: { message: "hello" } });
  now += 86400000;
  for (const brand of ["frameflix", "inmoment", "frameflix"])
    await f.call("/message", { brand, method: "POST", body: { message: "hello" } });
  const report = (await f.call("/admin/usage?days=all", { admin: true })).data;
  assert.equal(report.items.length, 4);
  assert.equal(report.items.find(x => x.brand === "threestar").total, 120);
  assert.equal(report.items.find(x => x.brand === "live").total, 50); // billed even when reply malformed
  assert.equal(report.items.find(x => x.brand === "frameflix").requests, 2);
  assert.equal(report.items.find(x => x.brand === "frameflix").reported, 0);
  assert.equal(report.items.find(x => x.brand === "inmoment").requests, 1);
  const today = (await f.call("/admin/usage?days=1", { admin: true })).data;
  assert.equal(today.items.find(x => x.brand === "threestar").requests, 0);
  const second = createAssistant({ env, dataDir: f.dir, clock: () => now });
  await new Promise(r => second.listen(0, "127.0.0.1", r));
  try {
    const response = await fetch(`http://127.0.0.1:${second.address().port}/admin/usage?days=all`, { headers: { "X-Assistant-Key": env.ASSISTANT_ADMIN_KEY } });
    assert.deepEqual(await response.json(), report);
  } finally { await new Promise(r => second.close(r)); }
  const stored = fs.readFileSync(path.join(f.dir, "usage.json"), "utf8");
  assert.ok(!stored.includes("hello") && !stored.includes(first.cookie));
});
async function fixture(t, opts = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "assistant-test-"));
  const requests = [];
  const server = createAssistant({
    env,
    dataDir: dir,
    fetch: async (url, o) => {
      requests.push(JSON.parse(o.body));
      return Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                reply: "We can help with event decor. What date is your event?",
                handoff: false,
              }),
            },
          },
        ],
      });
    },
    ...opts,
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const base = "http://127.0.0.1:" + server.address().port;
  t.after(async () => {
    await new Promise((r) => server.close(r));
    fs.rmSync(dir, { recursive: true, force: true });
  });
  async function call(
    p,
    {
      brand = "threestar",
      admin = false,
      key,
      method = "GET",
      body,
      cookie,
    } = {},
  ) {
    const r = await fetch(base + p, {
      method,
      headers: {
        "X-Assistant-Key":
          key || (admin ? env.ASSISTANT_ADMIN_KEY : env.ASSISTANT_PROXY_KEY),
        "X-Assistant-Brand": brand,
        "X-Assistant-Client": "visitor-1",
        "X-Chat-Request": "1",
        "Content-Type": "application/json",
        Cookie: cookie || "",
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const data = await r.json();
    return {
      status: r.status,
      data,
      cookie: r.headers.get("set-cookie")?.split(";")[0],
    };
  }
  return { call, requests, base, dir };
}
test("daily caps pause AI across new sessions but keep callbacks available and reset next UTC day", async (t) => {
  let now = Date.parse("2026-12-06T23:59:00Z");
  const f = await fixture(t, { clock: () => now, env: { ...env, ASSISTANT_SITE_DAILY_REQUESTS: "1", ASSISTANT_DAILY_REQUESTS: "2" } });
  const post = brand => f.call("/message", { brand, method: "POST", body: { message: "Hello" } });
  assert.equal((await post("threestar")).data.paused, undefined);
  assert.equal((await post("threestar")).data.paused, true);
  assert.equal((await post("live")).data.paused, undefined);
  assert.equal((await post("frameflix")).data.paused, true);
  assert.equal(f.requests.length, 2);
  const lead = await f.call("/lead", { brand: "frameflix", method: "POST", body: { name: "Guest", phone: "+15551234567", consent: true, type: "callback" } });
  assert.equal(lead.status, 201);
  now += 120000;
  assert.equal((await post("threestar")).data.paused, undefined);
  assert.equal(f.requests.length, 3);
});
test("daily ledger reservations survive restart, enforce tokens and account for prior usage", () => {
  const create = require("../daily-caps.cjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "caps-test-"));
  const file = path.join(dir, "caps.json");
  const args = { file, write: (p,v) => fs.writeFileSync(p, JSON.stringify(v)), clock: () => Date.parse("2026-12-06T12:00:00Z"), usage: { days: {} }, env: { ASSISTANT_SITE_DAILY_TOKENS: "100", ASSISTANT_DAILY_TOKENS: "150" } };
  try {
    let caps = create(args);
    const ticket = caps.reserve("live", 60);
    assert.ok(ticket);
    assert.equal(caps.reserve("live", 60), null);
    caps = create(args);
    assert.equal(caps.reserve("live", 60), null);
    assert.ok(caps.reserve("threestar", 60));
    assert.equal(caps.reserve("frameflix", 60), null);
    caps.settle(ticket, 90);
    assert.equal(caps.status().total.tokens, 150);
    caps.settle(null, 0);
    assert.equal(caps.status().total.tokens, 150);
    fs.unlinkSync(file);
    caps = create({ ...args, usage: { days: { "2026-12-06": { live: { requests: 5, reported: 5, total: 20 } } } } });
    assert.equal(caps.reserve("live", 1), null);
    assert.throws(() => create({ ...args, env: { ASSISTANT_DAILY_REQUESTS: "invalid" } }));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
test("concurrent calls reserve the last allowance before contacting the provider", async (t) => {
  let release, entered;
  const started = new Promise(r => { entered = r; });
  const wait = new Promise(r => { release = r; });
  const f = await fixture(t, { env: { ...env, ASSISTANT_DAILY_REQUESTS: "1" }, fetch: async () => {
    entered(); await wait;
    return Response.json({ choices: [{ message: { content: '{"reply":"Hello","handoff":false}' } }] });
  }});
  const first = f.call("/message", { method: "POST", body: { message: "Hello" } });
  await started;
  const second = await f.call("/message", { brand: "live", method: "POST", body: { message: "Hello" } });
  release();
  assert.equal(second.data.paused, true);
  await first;
});
test("preferred name is remembered per service, available to admin and cleared with history", async (t) => {
  const f = await fixture(t);
  assert.equal((await f.call("/history", { method: "POST", body: { name: "   " } })).status, 400);
  const intro = await f.call("/history", { method: "POST", body: { name: "  José  " } });
  assert.equal(intro.data.visitorName, "José");
  assert.equal(f.requests.length, 0); // Introduction does not consume AI tokens.
  const cookie = intro.cookie;
  assert.equal((await f.call("/history", { cookie })).data.visitorName, "José");
  assert.equal((await f.call("/history", { cookie, brand: "live" })).data.visitorName, "");
  const list = await f.call("/admin/conversations?q=Jos", { admin: true });
  assert.equal(list.data.items[0].visitorName, "José");
  await f.call("/message", { method: "POST", cookie, body: { message: "Hello" } });
  assert.match(f.requests[0].messages.at(-1).content, /José/);
  await f.call("/history", { method: "DELETE", cookie });
  assert.equal((await f.call("/history", { cookie })).data.visitorName, "");
});
test("service context, private durable history, lead consent, idempotency and admin management", async (t) => {
  const f = await fixture(t);
  for (const brand of ["threestar", "inmoment", "frameflix", "live"])
    assert.equal((await f.call("/config", { brand })).status, 200);
  const first = await f.call("/message", {
    method: "POST",
    body: { message: "What do you offer?", page: "/events?private=secret" },
  });
  assert.equal(first.status, 200);
  assert.match(first.cookie, /im_chat_threestar=/);
  assert.equal(f.requests[0].model, "openclaw/website");
  assert.equal(f.requests[0].tool_choice, "none");
  assert.ok(!JSON.stringify(f.requests[0]).includes("private=secret"));
  assert.match(f.requests[0].messages[0].content, /Threestar/);
  assert.equal(f.requests[0].user, undefined);
  const cookie = first.cookie;
  assert.equal((await f.call("/history", { cookie })).data.messages.length, 2);
  assert.equal((await f.call("/history")).data.messages.length, 0);
  assert.equal(
    (await f.call("/history", { brand: "live", cookie })).data.messages.length,
    0,
  );
  await f.call("/message", {
    method: "POST",
    cookie,
    body: { message: "We have 80 guests" },
  });
  assert.equal(f.requests[1].messages.length, 4);
  assert.equal(
    (
      await f.call("/lead", {
        method: "POST",
        cookie,
        body: { name: "Guest", email: "guest@example.com" },
      })
    ).status,
    400,
  );
  assert.equal(
    (
      await f.call("/lead", {
        method: "POST",
        cookie,
        body: {
          name: "Guest",
          email: "guest@example.com",
          type: "callback",
          consent: true,
        },
      })
    ).status,
    400,
  );
  const body = {
    name: "Guest",
    email: "guest@example.com",
    phone: "+1 555 123 4567",
    type: "callback",
    consent: true,
    preferred: "After 4 pm Ontario",
  };
  const lead = await f.call("/lead", { method: "POST", cookie, body });
  assert.equal(lead.status, 201);
  assert.equal(
    (await f.call("/lead", { method: "POST", cookie, body })).data.reference,
    lead.data.reference,
  );
  assert.equal((await f.call("/admin/conversations")).status, 403);
  assert.equal((await f.call("/history", { key: "bad" })).status, 401);
  const list = await f.call("/admin/conversations?brand=threestar&leads=1", {
    admin: true,
  });
  assert.equal(list.data.total, 1);
  assert.equal(list.data.items[0].lead.type, "callback");
  const id = list.data.items[0].id;
  assert.equal(
    (
      await f.call("/admin/conversation/" + id, {
        admin: true,
        method: "POST",
        body: { status: "Contacted", notes: "Call tomorrow" },
      })
    ).status,
    200,
  );
  assert.equal(
    (await f.call("/admin/conversation/" + id, { admin: true })).data.notes,
    "Call tomorrow",
  );
  assert.equal(
    (await f.call("/history", { method: "DELETE", cookie })).status,
    200,
  );
  assert.equal(
    (await f.call("/admin/conversations", { admin: true })).data.total,
    0,
  );
});
test("unavailable or malformed provider gives honest handoff without recording a callback", async (t) => {
  for (const response of ["malformed", "tools", "offline"]) {
    await t.test(response, async (t) => {
      const f = await fixture(t, {
        fetch: async () => {
          if (response === "offline") throw Error("secret error");
          return Response.json({
            choices: [
              {
                message:
                  response === "tools"
                    ? { tool_calls: [{}], content: "Done" }
                    : { content: "not JSON" },
              },
            ],
          });
        },
      });
      const r = await f.call("/message", {
        method: "POST",
        body: { message: "Book a callback" },
      });
      assert.equal(r.data.handoff, true);
      assert.equal(r.data.unavailable, true);
      assert.ok(!r.data.reply.includes("secret"));
      const list = await f.call("/admin/conversations", { admin: true });
      assert.equal(list.data.items[0].lead, null);
    });
  }
});
test("disabled brand, popup settings, persistence and retention", async (t) => {
  let time = Date.now();
  const f = await fixture(t, { clock: () => time });
  const config = await f.call("/config");
  assert.equal(config.data.autoOpen, true);
  assert.equal(config.data.autoOpenDelay, 8);
  await f.call("/message");
  assert.equal(fs.readdirSync(path.join(f.dir, "conversations")).length, 0);
  await f.call("/admin/profiles", {
    admin: true,
    method: "POST",
    body: {
      brand: "live",
      knowledge: "Approved live facts",
      enabled: false,
      autoOpen: false,
      autoOpenDelay: 15,
    },
  });
  const live = await f.call("/config", { brand: "live" });
  assert.equal(live.data.autoOpen, false);
  assert.equal(live.data.autoOpenDelay, 15);
  assert.equal(
    (
      await f.call("/message", {
        brand: "live",
        method: "POST",
        body: { message: "Hello" },
      })
    ).status,
    503,
  );
  const a = await f.call("/message", {
    method: "POST",
    body: { message: "Hello" },
  });
  assert.ok(fs.readdirSync(path.join(f.dir, "conversations")).length);
  time += 91 * 86400000;
  assert.equal(
    (await f.call("/history", { cookie: a.cookie })).data.messages.length,
    0,
  );
});
test("proxy enforces same origin, fixed brand, public allowlist and keeps keys server side", async (t) => {
  const f = await fixture(t);
  const p = http.createServer((req, res) =>
    proxy(req, res, {
      brand: "frameflix",
      env: {
        ...env,
        ASSISTANT_URL: f.base,
        PUBLIC_ORIGIN: "https://frameflix.example",
      },
    }),
  );
  await new Promise((r) => p.listen(0, "127.0.0.1", r));
  t.after(() => new Promise((r) => p.close(r)));
  const base = "http://127.0.0.1:" + p.address().port;
  let r = await fetch(base + "/assistant/config", {
    headers: { "X-Assistant-Brand": "live" },
  });
  assert.equal((await r.json()).name, "FrameFlix");
  r = await fetch(base + "/assistant/admin/conversations");
  assert.equal(r.status, 404);
  r = await fetch(base + "/assistant/message", {
    method: "POST",
    headers: {
      Origin: "https://evil.example",
      "Content-Type": "application/json",
      "X-Chat-Request": "1",
    },
    body: JSON.stringify({ message: "Hello" }),
  });
  assert.equal(r.status, 403);
  r = await fetch(base + "/assistant/message", {
    method: "POST",
    headers: {
      Origin: "https://frameflix.example",
      "Content-Type": "application/json",
      "X-Chat-Request": "1",
    },
    body: JSON.stringify({ message: "Hello" }),
  });
  assert.equal(r.status, 200);
  assert.ok(!JSON.stringify(await r.json()).includes("server-secret"));
  assert.match(f.requests[0].messages[0].content, /FrameFlix/);
});
test("simultaneous messages cannot overwrite history", async (t) => {
  let release;
  const blocked = new Promise((r) => (release = r));
  let entered;
  const started = new Promise((r) => (entered = r));
  const f = await fixture(t, {
    fetch: async () => {
      entered();
      await blocked;
      return Response.json({
        choices: [
          { message: { content: '{"reply":"Hello","handoff":false}' } },
        ],
      });
    },
  });
  const seed = await f.call("/lead", {
    method: "POST",
    body: { name: "Visitor", email: "v@example.com", consent: true },
  });
  const first = f.call("/message", {
    cookie: seed.cookie,
    method: "POST",
    body: { message: "One" },
  });
  await started;
  const second = await f.call("/message", {
    cookie: seed.cookie,
    method: "POST",
    body: { message: "Two" },
  });
  assert.equal(second.status, 409);
  const inbox = (await f.call("/admin/conversations", { admin: true })).data;
  assert.equal((await f.call("/admin/conversation/" + inbox.items[0].id, {
    admin: true, method: "POST", body: { action: "takeover" },
  })).status, 409);
  release();
  assert.equal((await first).status, 200);
  assert.equal(
    (await f.call("/history", { cookie: seed.cookie })).data.messages.length,
    2,
  );
});
