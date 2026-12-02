import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../shared-public/', import.meta.url));
const policies = JSON.parse(fs.readFileSync(path.join(root, 'policies.json'), 'utf8'));
const escape = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function registerServicePolicies(app) {
  for (const file of ['service-privacy.js', 'service-privacy.css'])
    app.get('/service-policies/' + file, (_req, res) => {
      res.set('Cache-Control', 'no-cache');
      res.sendFile(path.join(root, file));
    });
  app.get('/legal/:policy', (req, res) => {
    const policy = Object.hasOwn(policies, req.params.policy) ? policies[req.params.policy] : null;
    if (!policy) return res.status(404).send('Policy not found');
    res.set({ 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    res.type('html').send(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(policy.title)} · InMoment</title><link rel="stylesheet" href="/service-policies/service-privacy.css"></head><body><main class="service-policy"><a href="/">InMoment</a><h1>${escape(policy.title)}</h1><p>Updated ${escape(policy.updated)}</p>${policy.sections.map(s => `<section><h2>${escape(s.heading)}</h2><p>${escape(s.body)}</p></section>`).join('')}<p><a href="mailto:hello@inmomentservices.com?subject=Privacy%20request">Email privacy and support</a></p><nav aria-label="Policies">${Object.entries(policies).map(([key, p]) => `<a href="/legal/${key}">${escape(p.title)}</a>`).join(' · ')}</nav></main></body></html>`);
  });
}
