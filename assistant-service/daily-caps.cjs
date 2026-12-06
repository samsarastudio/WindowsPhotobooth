const fs = require("node:fs");
// Single-process ledger, reserved synchronously before any network call.
module.exports = function dailyCaps({ file, write, clock, env, usage }) {
  const value = (key, fallback) => {
    if (env[key] === undefined || env[key] === "") return fallback;
    const n = Number(env[key]);
    if (!Number.isSafeInteger(n) || n < 0) throw Error(`Invalid ${key}`);
    return n; // zero deliberately pauses AI
  };
  const limits = {
    siteRequests: value("ASSISTANT_SITE_DAILY_REQUESTS", 5),
    globalRequests: value("ASSISTANT_DAILY_REQUESTS", 15),
    siteTokens: value("ASSISTANT_SITE_DAILY_TOKENS", 20000),
    globalTokens: value("ASSISTANT_DAILY_TOKENS", 50000),
  };
  let ledger = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
  function current() {
    const date = new Date(clock()).toISOString().slice(0, 10);
    if (ledger?.date !== date) {
      const sites = {};
      // Do not grant a fresh allowance when upgrading an already active day.
      for (const [brand, row] of Object.entries(usage.days[date] || {}))
        sites[brand] = { requests: row.requests, tokens: row.total + (row.requests - row.reported) * 8192 };
      ledger = { date, sites };
    }
    return ledger;
  }
  function status() {
    const day = current();
    const total = Object.values(day.sites).reduce((a, b) => ({ requests: a.requests + b.requests, tokens: a.tokens + b.tokens }), { requests: 0, tokens: 0 });
    return { date: day.date, limits, total, sites: day.sites };
  }
  function reserve(brand, tokens) {
    const s = status(), row = s.sites[brand] || { requests: 0, tokens: 0 };
    if (row.requests >= limits.siteRequests || s.total.requests >= limits.globalRequests ||
        row.tokens + tokens > limits.siteTokens || s.total.tokens + tokens > limits.globalTokens) return null;
    const before = structuredClone(ledger);
    ledger.sites[brand] = { requests: row.requests + 1, tokens: row.tokens + tokens };
    try { write(file, ledger); } catch (e) { ledger = before; throw e; }
    return { date: ledger.date, brand, tokens };
  }
  function settle(ticket, reportedTotal) {
    if (!ticket || current().date !== ticket.date || !Number.isSafeInteger(reportedTotal) || reportedTotal <= ticket.tokens) return;
    // Never refund reservations: missing usage, timeouts and restarts cannot reset them.
    ledger.sites[ticket.brand].tokens += reportedTotal - ticket.tokens;
    write(file, ledger);
  }
  return { status, reserve, settle };
};
