import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import fs from 'node:fs';
import { registerServicePolicies } from '../src/service-policies.js';

test('Shared policy pages and consent assets are public, accessible and have no payment checkout', async t => {
  const app = express(); registerServicePolicies(app);
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  for (const slug of ['privacy','terms','refunds','cookies','business','deletion']) {
    const response = await fetch(base + '/legal/' + slug), html = await response.text();
    assert.equal(response.status, 200);
    assert.match(html, /lang="en"/);
    assert.match(html, /<h1>/);
    assert.match(html, /mailto:hello@inmomentservices.com/);
    assert.ok(!html.includes('<form'));
  }
  assert.equal((await fetch(base + '/legal/not-a-policy')).status, 404);
  assert.equal((await fetch(base + '/legal/constructor')).status, 404);
  for (const file of ['service-privacy.js', 'service-privacy.css'])
    assert.equal((await fetch(base + '/service-policies/' + file)).status, 200);
});

test('Each service entry point registers shared policies and guest pages include controls', () => {
  for (const file of ['src/client/server.js','src/live/server.js','src/index.js'])
    assert.match(fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8'), /registerServicePolicies\(app\)/);
  for (const file of ['client-public/gallery.html','live-public/index.html','public/index.html'])
    assert.match(fs.readFileSync(new URL('../' + file, import.meta.url), 'utf8'), /service-policies\/service-privacy.js/);
});
