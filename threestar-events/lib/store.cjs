const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '..');
const directory = path.resolve(process.env.DATA_DIR || path.join(root, 'runtime'));
fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
fs.mkdirSync(path.join(directory, 'uploads'), { recursive: true, mode: 0o700 });
const file = path.join(directory, 'database.json');
function initial() {
  return { version: 1, users: [], sessions: [], leads: [], jobs: [], audit: [],
    settings: { email: 'hello@inmomentservices.com', phone: '', notificationEmail: 'hello@inmomentservices.com', serviceArea: 'Guelph, Kitchener, Waterloo, Mississauga and communities toward Toronto', experiencesEnabled: true },
    events: JSON.parse(fs.readFileSync(path.join(root, 'data/events.json'))),
    library: JSON.parse(fs.readFileSync(path.join(root, 'data/library.json'))) };
}
let db = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : initial();
function persist(value) {
  const temp = file + '.tmp';
  const fd = fs.openSync(temp, 'w', 0o600);
  try { fs.writeFileSync(fd, JSON.stringify(value)); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
  fs.renameSync(temp, file);
}
if (!fs.existsSync(file)) persist(db);
// One process owns this store. Mutations are synchronous and published only after disk commit.
function update(fn) { const next = structuredClone(db); const result = fn(next); persist(next); db = next; return result; }
function audit(d, actor, action, target = '') {
  d.audit.push({ id: crypto.randomUUID(), at: new Date().toISOString(), actor, action, target });
  d.audit = d.audit.slice(-5000);
}
module.exports = { read: () => db, update, audit, directory, file, root };
