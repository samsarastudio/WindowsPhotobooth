const crypto = require('node:crypto');
const { promisify } = require('node:util');
const scrypt = promisify(crypto.scrypt);
const store = require('./store.cjs');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
async function hashPassword(password) {
  if (typeof password !== 'string' || password.length < 14 || password.length > 200) throw Error('Use a password of 14–200 characters.');
  const salt = crypto.randomBytes(16).toString('hex');
  return `${salt}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}
async function checkPassword(password, hash) {
  const [salt, expected] = (hash || '0000000000000000:' + '0'.repeat(128)).split(':');
  const actual = await scrypt(String(password).slice(0, 200), salt, 64);
  return crypto.timingSafeEqual(actual, Buffer.from(expected, 'hex'));
}
function session(req) {
  const token = /(?:^|; )threestar_session=([a-f0-9]{64})(?:;|$)/.exec(req.headers.cookie || '')?.[1];
  if (!token) return null;
  const s = store.read().sessions.find(s => s.hash === digest(token) && s.expires > Date.now());
  const user = s && store.read().users.find(u => u.id === s.userId && !u.disabled);
  return user ? { ...s, user } : null;
}
function issue(user) {
  const token = crypto.randomBytes(32).toString('hex'), csrf = crypto.randomBytes(24).toString('hex');
  store.update(d => { d.sessions = d.sessions.filter(s => s.expires > Date.now()); d.sessions.push({ hash: digest(token), csrf, userId: user.id, expires: Date.now() + 8 * 3600000 }); store.audit(d, user.email, 'login'); });
  return { token, csrf };
}
module.exports = { hashPassword, checkPassword, session, issue };
