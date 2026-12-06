const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const store = require('./lib/store.cjs'), auth = require('./lib/auth.cjs'), mail = require('./lib/notifications.cjs');
const assistantProxy = require('./lib/assistant-proxy.cjs');
const production = process.env.NODE_ENV === 'production';
const origin = new URL(process.env.PUBLIC_ORIGIN || 'http://127.0.0.1:3045');
if (production && (origin.protocol !== 'https:' || !process.env.DATA_DIR)) throw Error('Production requires HTTPS PUBLIC_ORIGIN and DATA_DIR.');
if (production && !store.read().users.some(u => u.role === 'owner' && !u.disabled)) throw Error('Create an owner with manage.cjs before starting production.');
const port = Number(process.env.PORT) || 3045;
const now = () => new Date().toISOString();
const uid = () => crypto.randomUUID();
const error = (status, message) => Object.assign(Error(message), { status });
const text = (value, max = 300) => String(value || '').trim().slice(0, max);
const emailOK = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const escape = value => String(value).replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
const rates = new Map();
function limit(key, max, period) {
  const entry = rates.get(key); const bucket = !entry || entry.until < Date.now() ? { n: 0, until: Date.now() + period } : entry;
  bucket.n++; rates.set(key, bucket);
  if (bucket.n > max) throw error(429, 'Too many attempts. Please try again later.');
}
setInterval(() => { for (const [key, value] of rates) if (value.until < Date.now()) rates.delete(key); }, 60000).unref();
const ip = req => process.env.TRUST_CLOUDFLARE === 'true' ? String(req.headers['cf-connecting-ip'] || req.socket.remoteAddress) : req.socket.remoteAddress;
function json(res, status, value) { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(value)); }
async function body(req, max = 65536) {
  if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] || '')) throw error(415, 'Use JSON content.');
  if (Number(req.headers['content-length']) > max) throw error(413, 'Upload is too large.');
  let size = 0; const chunks = [];
  for await (const chunk of req) { size += chunk.length; if (size > max) throw error(413, 'Upload is too large.'); chunks.push(chunk); }
  try { return JSON.parse(Buffer.concat(chunks).toString()); } catch { throw error(400, 'Invalid request.'); }
}
function sameOrigin(req) {
  const expected = production ? origin.origin : `http://${req.headers.host}`;
  if (req.headers.origin !== expected || req.headers['sec-fetch-site'] === 'cross-site') throw error(403, 'Please use this website to submit the request.');
}
function admin(req, roles = ['owner', 'manager', 'editor']) {
  const session = auth.session(req);
  if (!session) throw error(401, 'Please sign in.');
  if (!roles.includes(session.user.role)) throw error(403, 'This action requires a different staff role.');
  if (!['GET', 'HEAD'].includes(req.method)) { sameOrigin(req); if (req.headers['x-csrf-token'] !== session.csrf) throw error(403, 'Your session changed. Refresh and try again.'); }
  return session;
}
function publicEvents() {
  const d = store.read();
  return d.events.filter(e => e.status === 'published' && !e.deleted).map(e => ({ ...e, media: e.media.map(id => d.library.find(m => m.id === id)).filter(Boolean).map(({ id, src, thumb, type, alt, width, height }) => ({ id, src, thumb, type, alt, width, height })) }));
}
function visibleMedia(p) { return publicEvents().some(e => e.media.some(m => '/' + m.src === p || '/' + m.thumb === p)); }
function cookie(token, expires = false) { return `threestar_session=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${expires ? 0 : 28800}${production ? '; Secure' : ''}`; }
const types = { '.svg': 'image/svg+xml', '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.ttf': 'font/ttf', '.pdf': 'application/pdf' };
function serve(req, res, file, cache = 'no-cache') {
  const stat = fs.statSync(file); if (!stat.isFile()) throw error(404, 'Not found');
  const headers = { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cache, 'Accept-Ranges': 'bytes' };
  let start = 0, end = stat.size - 1, status = 200;
  if (req.headers.range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range);
    if (!match || (!match[1] && !match[2])) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    start = match[1] ? Number(match[1]) : Math.max(0, stat.size - Number(match[2]));
    end = match[1] && match[2] ? Math.min(Number(match[2]), end) : end;
    if (!Number.isSafeInteger(start) || start > end || start < 0) { res.writeHead(416, { 'Content-Range': `bytes */${stat.size}` }); return res.end(); }
    status = 206; headers['Content-Range'] = `bytes ${start}-${end}/${stat.size}`;
  }
  headers['Content-Length'] = end - start + 1; res.writeHead(status, headers);
  if (req.method === 'HEAD') return res.end();
  const stream = fs.createReadStream(file, { start, end }); stream.on('error', () => res.destroy()); res.on('close', () => stream.destroy()); stream.pipe(res);
}
const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN'); res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self'; connect-src 'self'; frame-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; object-src 'none'");
  if (production) res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  try {
    const host = req.headers.host || '';
    if (host !== origin.host && !/^localhost(?::\d+)?$|^127\.0\.0\.1(?::\d+)?$/.test(host)) throw error(403, 'Unknown hostname.');
    const url = new URL(req.url, origin); let p = decodeURIComponent(url.pathname);
    if (p.includes('\0') || p.includes('\\') || p.split('/').includes('..')) throw error(404, 'Not found');
    if (p.startsWith('/assistant/')) return assistantProxy(req,res,{brand:'threestar',client:ip(req)});
    if (p === '/api/health' && req.method === 'GET') return json(res, 200, { ok: true, service: 'threestar-events', version: '1.0.0' });
    if (p === '/api/events' && req.method === 'GET') return json(res, 200, publicEvents());
    if (p === '/api/site' && req.method === 'GET') { const { email, phone, serviceArea, experiencesEnabled } = store.read().settings; return json(res, 200, { email, phone, serviceArea, experiencesEnabled }); }
    if (p === '/api/login' && req.method === 'POST') {
      sameOrigin(req); limit('login:' + ip(req), 10, 15 * 60000);
      const b = await body(req); const email = text(b.email, 254).toLowerCase(); limit('account:' + email, 15, 15 * 60000);
      const user = store.read().users.find(u => u.email === email && !u.disabled);
      if (!await auth.checkPassword(b.password, user?.password) || !user) { store.update(d => store.audit(d, 'anonymous', 'login.failed')); throw error(401, 'Email or password is incorrect.'); }
      const s = auth.issue(user); res.setHeader('Set-Cookie', cookie(s.token)); return json(res, 200, { ok: true });
    }
    if (p === '/api/enquiries' && req.method === 'POST') {
      sameOrigin(req); limit('enquiry:' + ip(req), 8, 3600000); const b = await body(req, 16384);
      if (b.website) return json(res, 200, { reference: 'Received' });
      if (!text(b.name, 120) || !emailOK(b.email) || b.consent !== true) throw error(400, 'Add your name, a valid email and permission to reply.');
      if (!/^[a-f0-9-]{36}$/.test(b.requestId || '')) throw error(400, 'Refresh the form and try again.');
      const previous = store.read().leads.find(l => l.requestId === b.requestId);
      if (previous) return json(res, 200, { reference: previous.reference });
      if (b.date && !/^\d{4}-\d{2}-\d{2}$/.test(b.date)) throw error(400, 'Check the event date.');
      const lead = { id: uid(), reference: 'TS-' + crypto.randomBytes(4).toString('hex').toUpperCase(), requestId: b.requestId, name: text(b.name, 120), email: b.email.toLowerCase(), phone: text(b.phone, 50), occasion: text(b.occasion, 120), date: b.date || '', venue: text(b.venue, 200), message: text(b.message, 4000), source: text(b.source, 300), status: 'New', createdAt: now(), updatedAt: now(), notes: [], history: [], owner: '', followup: '', deleted: false, consentAt: now() };
      store.update(d => { d.leads.push(lead); d.jobs.push({ id: uid(), leadId: lead.id, status: 'pending', attempts: 0, next: Date.now() }); store.audit(d, 'guest', 'enquiry.created', lead.id); });
      return json(res, 201, { reference: lead.reference });
    }
    if (p.startsWith('/api/studio/')) {
      const session = admin(req), actor = session.user.email;
      if (p === '/api/studio/logout' && req.method === 'POST') { store.update(d => { d.sessions = d.sessions.filter(s => s.hash !== session.hash); }); res.setHeader('Set-Cookie', cookie('', true)); return json(res, 200, { ok: true }); }
      if (p === '/api/studio/state' && req.method === 'GET') {
        const d = store.read(); return json(res, 200, { library: d.library, events: d.events, csrf: session.csrf, user: { email: actor, role: session.user.role }, settings: d.settings, mailConfigured: mail.configured() });
      }
      if (p === '/api/studio/event' && req.method === 'POST') {
        const b = await body(req), known = new Set(store.read().library.map(m => m.id));
        if (!text(b.title, 120) || !Array.isArray(b.media) || !b.media.length || b.media.length > 300 || b.media.some(id => !known.has(id))) throw error(400, 'Add a title and 1–300 valid media items.');
        if (b.status === 'published' && session.user.role === 'editor') throw error(403, 'A manager must publish this story.');
        const existing = store.read().events.find(e => e.id === b.id);
        if (existing?.status === 'published' && session.user.role === 'editor') throw error(403, 'A manager must edit a published story.');
        const event = { id: existing?.id || uid(), title: text(b.title, 120), description: text(b.description, 3000), category: b.category === 'details' ? 'details' : 'celebrations', location: text(b.location, 150), date: text(b.date, 20), status: b.status === 'published' ? 'published' : 'draft', media: [...new Set(b.media)], cover: b.media.includes(b.cover) ? b.cover : b.media[0], updatedAt: now(), deleted: false };
        store.update(d => { const at = d.events.findIndex(e => e.id === event.id); if (at >= 0) d.events[at] = event; else d.events.push(event); store.audit(d, actor, 'event.' + event.status, event.id); }); return json(res, 200, event);
      }
      if (p === '/api/studio/event-trash' && req.method === 'POST') {
        admin(req, ['owner', 'manager']); const b = await body(req);
        store.update(d => { const e = d.events.find(e => e.id === b.id); if (!e) throw error(404, 'Event not found'); e.deleted = b.deleted !== false; e.status = 'draft'; store.audit(d, actor, e.deleted ? 'event.trashed' : 'event.restored', e.id); }); return json(res, 200, { ok: true });
      }
      if (p === '/api/studio/upload' && req.method === 'POST') {
        const b = await body(req, 70 * 1024 * 1024); if (typeof b.base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(b.base64)) throw error(400, 'Invalid upload');
        const bytes = Buffer.from(b.base64, 'base64'); let ext, type;
        if (bytes.subarray(0,4).toString() === 'RIFF' && bytes.subarray(8,12).toString() === 'WEBP') { ext = 'webp'; type = 'image'; }
        else if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) { ext = 'jpg'; type = 'image'; }
        else if (bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) { ext = 'png'; type = 'image'; }
        else if (bytes.subarray(4,8).toString() === 'ftyp' && /^(isom|iso2|mp41|mp42|avc1|M4V )$/.test(bytes.subarray(8,12).toString())) { ext = 'mp4'; type = 'video'; }
        else throw error(400, 'Use JPEG, PNG, WebP or MP4.');
        if (bytes.length > (type === 'video' ? 50 : 8) * 1024 * 1024) throw error(413, 'Image limit: 8 MB. Video limit: 50 MB.');
        const id = crypto.createHash('sha256').update(bytes).digest('hex').slice(0,24); let media = store.read().library.find(m => m.id === id);
        if (!media) {
          const src = `uploads/${id}.${ext}`; fs.writeFileSync(path.join(store.directory, src), bytes, { mode: 0o600 });
          media = { id, name: text(b.name, 200), type, src, thumb: type === 'image' ? src : 'assets/film-poster-v2.jpg', alt: text(b.alt, 300) || 'Event photograph', width: Math.max(1, Math.min(12000, Number(b.width) || 1200)), height: Math.max(1, Math.min(12000, Number(b.height) || 800)) };
          store.update(d => { d.library.push(media); store.audit(d, actor, 'media.uploaded', id); });
        } return json(res, 201, media);
      }
      if (p === '/api/studio/leads' && req.method === 'GET') {
        admin(req, ['owner','manager']); const d = store.read(); return json(res, 200, { leads: d.leads, jobs: d.jobs, mailConfigured: mail.configured(), staff: d.users.filter(u => !u.disabled).map(({ id,email }) => ({ id,email })) });
      }
      if (p === '/api/studio/lead' && req.method === 'POST') {
        admin(req, ['owner','manager']); const b = await body(req);
        store.update(d => { const l = d.leads.find(l => l.id === b.id); if (!l) throw error(404, 'Enquiry not found.');
          if (b.purge) { if (session.user.role !== 'owner' || !l.deleted) throw error(403, 'Only the owner can permanently delete a trashed enquiry.'); d.leads = d.leads.filter(x => x.id !== l.id); d.jobs = d.jobs.filter(x => x.leadId !== l.id); store.audit(d, actor, 'enquiry.deleted', l.id); return; }
          if (b.status && !['New','Contacted','Consultation','Proposal sent','Booked','Completed','Lost','Spam'].includes(b.status)) throw error(400, 'Invalid stage.');
          if (b.status && b.status !== l.status) { l.history.push({ at: now(), actor, from: l.status, to: b.status }); l.status = b.status; }
          if (b.note) l.notes.push({ at: now(), actor, text: text(b.note, 4000) });
          if (typeof b.followup === 'string') l.followup = text(b.followup, 20);
          if (typeof b.owner === 'string') l.owner = d.users.some(u => u.id === b.owner) ? b.owner : '';
          if (typeof b.deleted === 'boolean') l.deleted = b.deleted;
          l.updatedAt = now(); store.audit(d, actor, 'enquiry.updated', l.id);
        }); return json(res, 200, { ok: true });
      }
      if (p === '/api/studio/notification-retry' && req.method === 'POST') {
        admin(req, ['owner','manager']); const b = await body(req); store.update(d => { const j = d.jobs.find(j => j.id === b.id); if (!j) throw error(404, 'Notification not found'); j.status = 'pending'; j.next = Date.now(); j.attempts = 0; }); return json(res, 200, { ok: true });
      }
      if (p === '/api/studio/settings' && req.method === 'POST') {
        admin(req, ['owner']); const b = await body(req);
        for (const field of ['email','notificationEmail']) if (b[field] && !emailOK(b[field])) throw error(400, 'Check the email addresses.');
        store.update(d => { d.settings = { email: b.email || '', phone: text(b.phone, 60), notificationEmail: b.notificationEmail || '', serviceArea: text(b.serviceArea, 500), experiencesEnabled: b.experiencesEnabled !== false }; store.audit(d, actor, 'settings.updated'); }); return json(res, 200, { ok: true });
      }
      if (p === '/api/studio/users' && req.method === 'GET') { admin(req, ['owner']); return json(res, 200, store.read().users.map(({ id,email,role,disabled }) => ({ id,email,role,disabled }))); }
      if (p === '/api/studio/users' && req.method === 'POST') {
        admin(req, ['owner']); const b = await body(req); if (!emailOK(b.email) || !['owner','manager','editor'].includes(b.role)) throw error(400, 'Check email and role.');
        if (b.password && (typeof b.password !== 'string' || b.password.length < 14 || b.password.length > 200)) throw error(400, 'Use a password of 14–200 characters.');
        const hash = b.password ? await auth.hashPassword(b.password) : null;
        store.update(d => { let u = d.users.find(u => u.email === b.email.toLowerCase()); if (!u) { if (!hash) throw error(400, 'A new staff account needs a password.'); u = { id: uid(), email: b.email.toLowerCase() }; d.users.push(u); }
          if (u.id === session.user.id && (b.disabled || b.role !== 'owner')) throw error(400, 'You cannot disable or demote your own owner account.');
          u.role = b.role; u.disabled = b.disabled === true; if (hash) u.password = hash; d.sessions = d.sessions.filter(s => s.userId !== u.id); store.audit(d, actor, 'user.updated', u.id);
        }); return json(res, 200, { ok: true });
      }
      if (p === '/api/studio/audit' && req.method === 'GET') { admin(req, ['owner']); return json(res, 200, store.read().audit.slice(-300).reverse()); }
      throw error(404, 'Not found');
    }
    if (!['GET','HEAD'].includes(req.method)) throw error(405, 'Method not allowed');
    if (p === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(`User-agent: *\nDisallow: /admin\nDisallow: /studio\nDisallow: /api/studio/\nSitemap: ${origin.origin}/sitemap.xml\n`); }
    if (p === '/sitemap.xml') { res.writeHead(200, { 'Content-Type': 'application/xml' }); return res.end(`<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escape(origin.origin)}/</loc></url></urlset>`); }
    if (p === '/admin' || p === '/studio' || p === '/studio.html') p = auth.session(req) ? '/studio.html' : '/login.html';
    if (p === '/') p = '/index.html';
    if (p === '/privacy' || p === '/terms') p += '.html';
    if (/^\/(media|uploads)\/[a-zA-Z0-9._-]+$/.test(p)) { if (!auth.session(req) && !visibleMedia(p)) throw error(404, 'Not found'); return serve(req, res, path.join(p.startsWith('/uploads/') ? store.directory : store.root, p.slice(1)), 'private, no-cache'); }
    if (!/^\/(?:index\.html|studio\.html|login\.html|privacy\.html|terms\.html|style\.css|studio\.css|admin\.css|app\.js|studio\.js|admin\.js|login\.js|assets\/[a-zA-Z0-9._-]+)$/.test(p)) throw error(404, 'Not found');
    if (p === '/index.html') {
      let html = fs.readFileSync(path.join(store.root, 'index.html'), 'utf8');
      html = html.replaceAll('__PUBLIC_ORIGIN__', escape(origin.origin));
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return res.end(req.method === 'HEAD' ? '' : html);
    }
    serve(req, res, path.join(store.root, p.slice(1)), p.startsWith('/assets/') ? 'public, max-age=3600' : 'private, no-store');
  } catch (e) {
    if (res.headersSent) return res.end();
    const status = e.status || (e.code === 'ENOENT' ? 404 : 500);
    if (status === 500) console.error('Request failed:', e.code || e.name);
    json(res, status, { error: status === 500 ? 'Something went wrong. Please try again.' : e.message });
  }
});
server.requestTimeout = 120000; server.headersTimeout = 30000;
server.listen(port, '127.0.0.1', () => console.log(`Threestar Events: http://127.0.0.1:${server.address().port}`));
const worker = setInterval(() => mail.tick().catch(() => console.error('Notification worker failed')), 15000); worker.unref();
for (const signal of ['SIGTERM','SIGINT']) process.on(signal, () => { clearInterval(worker); server.close(() => process.exit(0)); setTimeout(() => process.exit(1), 10000).unref(); });
