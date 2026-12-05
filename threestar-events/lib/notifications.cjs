const store = require('./store.cjs');
let running = false;
function configured() { return Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM); }
async function tick() {
  if (running || !configured()) return;
  running = true;
  try {
    const job = store.read().jobs.find(j => j.status === 'pending' && j.next <= Date.now());
    if (!job) return;
    const lead = store.read().leads.find(l => l.id === job.leadId);
    if (!lead || lead.deleted) return store.update(d => { d.jobs.find(j => j.id === job.id).status = 'cancelled'; });
    const to = store.read().settings.notificationEmail;
    if (!to) return;
    const transport = require('nodemailer').createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true', requireTLS: process.env.SMTP_SECURE !== 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
      connectionTimeout: 10000, socketTimeout: 20000, disableFileAccess: true, disableUrlAccess: true });
    try {
      await transport.sendMail({ from: process.env.MAIL_FROM, to, replyTo: lead.email,
        messageId: `<${job.id}@threestar.inmomentservices.com>`, subject: `New event enquiry · ${lead.reference}`,
        text: `${lead.name}\n${lead.occasion}\nDate: ${lead.date || 'To be confirmed'}\nVenue: ${lead.venue || 'To be confirmed'}\n\nReview and reply from ${process.env.PUBLIC_ORIGIN || 'https://threestar.inmomentservices.com'}/admin` });
      store.update(d => { const j = d.jobs.find(j => j.id === job.id); j.status = 'sent'; j.sentAt = new Date().toISOString(); j.error = ''; });
    } catch {
      store.update(d => { const j = d.jobs.find(j => j.id === job.id); j.attempts++; j.error = 'SMTP delivery failed. Check mail configuration.'; j.next = Date.now() + Math.min(3600000, 60000 * 2 ** j.attempts); if (j.attempts >= 8) j.status = 'failed'; });
    } finally { transport.close(); }
  } finally { running = false; }
}
module.exports = { tick, configured };
