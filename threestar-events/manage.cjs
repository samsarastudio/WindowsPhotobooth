// Run with the service stopped; shares the same DATA_DIR as the server.
const fs = require('node:fs'), crypto = require('node:crypto');
const store = require('./lib/store.cjs');
const { hashPassword } = require('./lib/auth.cjs');
(async () => {
  const [command, email] = process.argv.slice(2);
  if (command === 'admin' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email || '')) {
    if (process.stdin.isTTY) throw Error('Pipe the password from stdin. See deploy/README.md.');
    const password = fs.readFileSync(0, 'utf8').trim();
    const hash = await hashPassword(password);
    store.update(d => {
      let u = d.users.find(u => u.email === email.toLowerCase());
      if (!u) { u = { id: crypto.randomUUID(), email: email.toLowerCase(), role: 'owner' }; d.users.push(u); }
      u.password = hash; u.disabled = false;
      d.sessions = d.sessions.filter(s => s.userId !== u.id);
      store.audit(d, 'local CLI', 'admin.credentials-reset', u.id);
    });
    console.log('Administrator credentials saved. Start the service and sign in at /admin.');
  } else { throw Error('Usage: node manage.cjs admin EMAIL < password-from-stdin (stop the service first)'); }
})().catch(e => { console.error(e.message); process.exitCode = 1; });
