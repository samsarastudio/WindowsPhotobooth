const test = require('node:test');
const assert = require('node:assert/strict');
const proxy = require('./lib/assistant-proxy.cjs');
test('public assistant stays available without opening automatically', async () => {
  const original = global.fetch;
  let status, body;
  try {
    global.fetch = async () => Response.json({ enabled: true, autoOpen: true });
    await proxy(
      { url: '/assistant/config', method: 'GET', headers: {}, socket: { remoteAddress: '127.0.0.1' } },
      { writeHead(code) { status = code; }, end(value) { body = value; } },
      { brand: 'threestar', env: { ASSISTANT_PROXY_KEY: 'test-only' } },
    );
    assert.equal(status, 200);
    assert.deepEqual(JSON.parse(body), { enabled: true, autoOpen: false });
  } finally { global.fetch = original; }
});
