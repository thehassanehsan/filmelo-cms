// Phone notifications. The keys are made once and kept in the database; the private one never leaves the server.
const webpush = require('web-push');
const { pool } = require('../db/schema');
const { getSetting, setSetting } = require('./settings');

// Only the real delivery services of Google, Apple, Mozilla and Microsoft
const SERVICES = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
const okEndpoint = (e) => { try { const u = new URL(e); return u.protocol === 'https:' && !u.port && !u.username && SERVICES.test(u.hostname) && e.length < 1000; } catch { return false; } };

let making;
const keys = () => making ||= (async () => {
  let k = await getSetting('push_keys');
  if (!k) {
    await pool.query(`INSERT INTO app_settings (key,value) VALUES ('push_keys',$1) ON CONFLICT DO NOTHING`, [JSON.stringify(webpush.generateVAPIDKeys())]);
    k = await getSetting('push_keys');
  }
  return k;
})().catch(e => { making = null; throw e; });

const deliver = (sub, body, k) => webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, body,
  { vapidDetails: { subject: 'https://filmelo-cms-1.vercel.app', publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 86400, urgency: 'high', timeout: 10000 });

// Sends to every device this person turned on. Never holds up or breaks what caused it.
const push = async (userId, { title, body, url, tag }) => {
  try {
    const subs = (await pool.query('SELECT s.* FROM push_subs s JOIN users u ON u.id=s.user_id WHERE s.user_id=$1 AND u.is_active', [userId])).rows;
    if (!subs.length) return 0;
    const k = await keys(), text = JSON.stringify({ title: String(title).slice(0, 120), body: String(body || '').slice(0, 240), url, tag });
    const sent = await Promise.all(subs.map(s => deliver(s, text, k).then(() => 1, async e => {
      if ([404, 410, 403].includes(e.statusCode)) await pool.query('DELETE FROM push_subs WHERE id=$1', [s.id]); // turned off on that device
      else console.error('Push:', e.statusCode || e.message);
      return 0;
    })));
    return sent.reduce((a, b) => a + b, 0);
  } catch (e) { console.error('Push:', e.message); return 0; }
};

// Once each morning (9 to noon in Lahore): what is due today or late, only to people who have something
const morning = async () => {
  const now = new Date(Date.now() + 5 * 36e5), day = now.toISOString().slice(0, 10), hour = now.getUTCHours();
  if (hour < 9 || hour >= 12) return;
  const first = await pool.query(`INSERT INTO app_settings (key,value) VALUES ('push_morning',$1) ON CONFLICT (key) DO UPDATE SET value=$1, updated_at=NOW() WHERE app_settings.value<>$1 RETURNING 1`, [JSON.stringify(day)]);
  if (!first.rowCount) return;
  const r = await pool.query(`SELECT u.id,u.role, COUNT(*) FILTER (WHERE t.due_date=$1::date)::int AS now, COUNT(*) FILTER (WHERE t.due_date<$1::date)::int AS late, (array_agg(t.title ORDER BY t.due_date))[1] AS one
    FROM tasks t JOIN users u ON u.id=t.assigned_to LEFT JOIN projects p ON p.id=t.project_id LEFT JOIN clients c ON c.id=p.client_id
    WHERE t.status<>'done' AND t.due_date<=$1::date AND u.is_active AND p.archived_at IS NULL AND c.archived_at IS NULL
      AND (u.is_super OR (COALESCE(p.is_hidden,false)=false AND COALESCE(c.is_hidden,false)=false)) GROUP BY u.id,u.role`, [day]);
  for (const x of r.rows) await push(x.id, { title: [x.now && `${x.now} due today`, x.late && `${x.late} late`].filter(Boolean).join(', '), body: x.now + x.late === 1 ? x.one : `Starting with: ${x.one}`, url: `/${x.role}`, tag: 'morning' });
  await postingSoon();
};
// Every day until a posting day: which brands still have no video for it
const postingSoon = async () => {
  const { coming } = require('./progress'), { rows } = require('./brands'), { notify } = require('./access');
  for (const u of (await pool.query(`SELECT id,role,name,is_super AS sees_private FROM users WHERE is_active AND role<>'client'`)).rows) {
    const missing = (await coming(u)).filter(s => !s.ready); if (!missing.length) continue;
    const names = new Map((await rows(u)).map(b => [b.id, b.name]));
    for (const date of [...new Set(missing.map(s => s.date))]) {
      const list = missing.filter(s => s.date === date), n = list[0].days, when = n === 0 ? 'today' : n === 1 ? 'tomorrow' : `on ${new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })}`;
      await notify(u.id, `Posting ${when}: ${list.length} ${list.length === 1 ? 'video' : 'videos'} not ready`, list.map(s => names.get(s.brand_id)).join(', '), 'posting', 'posting');
    }
  }
};
const start = () => setInterval(() => morning().catch(e => console.error('Morning:', e.message)), 5 * 60000).unref();

module.exports = { keys, push, okEndpoint, morning, postingSoon, start };
