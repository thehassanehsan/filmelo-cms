const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route } = require('../lib/http');

// Where people go in Filmelo: when they opened it, which pages they looked at and what they pressed.
// Nothing anyone types is ever kept. Only admins can read it, and hidden people stay hidden.
const KINDS = ['visit', 'page', 'tap', 'leave'], uuid = /^[0-9a-f-]{36}$/i;
const clip = (v, n) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
// people this admin may look at: hidden people and the logins of hidden clients only for whoever sees private things
const seen = (user, a = 'u') => user.sees_private ? 'TRUE' : `((COALESCE(${a}.is_hidden,false)=false OR ${a}.id='${user.id}') AND NOT EXISTS (SELECT 1 FROM clients hc WHERE hc.user_id=${a}.id AND hc.is_hidden))`;

router.use(auth);
router.post('/', route(async (req, res) => {
  const list = Array.isArray(req.body.events) ? req.body.events.slice(0, 60) : [], now = Date.now(), rows = [];
  for (const e of list) {
    if (!KINDS.includes(e?.kind)) continue;
    const at = Number(e.at), when = at > now - 864e5 && at < now + 6e4 ? new Date(at) : new Date();
    rows.push([e.kind, clip(e.path, 200), clip(e.label, 120) || null, when, clip(e.visit, 40) || null, e.kind === 'leave' ? Math.min(86400, Math.max(0, Math.round(Number(e.secs) || 0))) : null]);
  }
  if (rows.length) await pool.query(`INSERT INTO user_trail (user_id,kind,path,label,at,visit,secs) SELECT $1,* FROM UNNEST($2::text[],$3::text[],$4::text[],$5::timestamptz[],$6::text[],$7::int[])`,
    [req.user.id, ...[0, 1, 2, 3, 4, 5].map(i => rows.map(r => r[i]))]);
  res.status(204).end();
}));

router.use(requireRole('admin'));
// Everyone, newest first, with how long each visit lasted
router.get('/', route(async (req, res) => {
  const who = req.query.user, before = Date.parse(req.query.before) || Date.now() + 6e4;
  if (who && !uuid.test(who)) fail(404, 'Not found');
  const person = who ? (await pool.query(`SELECT u.id,u.name,u.role,u.avatar_initials,u.created_at,u.film_next,u.tour_next FROM users u WHERE u.id=$1 AND ${seen(req.user)}`, [who])).rows[0] || fail(404, 'Not found') : null;
  const r = await pool.query(`SELECT t.id::text,t.kind,t.path,t.label,t.at,t.visit,t.secs,u.id AS user_id,u.name AS user_name,u.role AS user_role,u.avatar_initials FROM user_trail t JOIN users u ON u.id=t.user_id
    WHERE ${seen(req.user)} AND t.at<$1 ${who ? 'AND t.user_id=$2' : ''} ORDER BY t.at DESC LIMIT 300`, who ? [new Date(before), who] : [new Date(before)]);
  let sum = null;
  if (person) sum = (await pool.query(`SELECT MAX(at) AS last_seen, COUNT(*) FILTER (WHERE kind='visit' AND at>NOW()-INTERVAL '7 days')::int AS visits_week, COUNT(*) FILTER (WHERE kind='visit')::int AS visits,
    COALESCE(SUM(secs) FILTER (WHERE kind='leave' AND at>NOW()-INTERVAL '7 days'),0)::int AS secs_week, COUNT(*) FILTER (WHERE kind='page' AND at>NOW()-INTERVAL '7 days')::int AS pages_week FROM user_trail WHERE user_id=$1`, [who])).rows[0];
  res.json({ person, summary: sum, events: r.rows, more: r.rows.length === 300 });
}));
// Who has been in, and when they were last seen
router.get('/people', route(async (req, res) => {
  const r = await pool.query(`SELECT u.id,u.name,u.role,u.avatar_initials,MAX(t.at) AS last_seen,COUNT(*) FILTER (WHERE t.kind='visit' AND t.at>NOW()-INTERVAL '7 days')::int AS visits_week
    FROM users u LEFT JOIN user_trail t ON t.user_id=u.id WHERE u.is_active AND ${seen(req.user)} GROUP BY u.id ORDER BY MAX(t.at) DESC NULLS LAST, u.name`);
  res.json(r.rows);
}));
module.exports = router;
