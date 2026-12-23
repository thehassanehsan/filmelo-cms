// Posting schedule: which brand posts on which day, and the checklist for each post
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { log, hiddenNames, visible } = require('../lib/access');
const { rows, one } = require('../lib/brands');
const { getSetting, setSetting } = require('../lib/settings');

const CHECKLIST = [
  { id: 'live', label: 'Post is live' }, { id: 'thumbnail', label: 'Thumbnail set' }, { id: 'story', label: 'Story shared' },
  { id: 'collab', label: 'Collaboration sent' }, { id: 'groups', label: 'Shared to Facebook groups' }, { id: 'local', label: 'Collab request sent to local pages' },
];
const isDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
const plus = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const weekday = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
const lahoreDay = (iso) => new Date(Date.parse(iso) + 5 * 36e5).toISOString().slice(0, 10); // the team's day

// Videos that went out on these days, linked from their cards
const wentOut = async (user, from, to) => (await pool.query(`SELECT b.id AS brand_id,t.posted_on AS day,t.id,t.title,t.kind,t.post_id FROM tasks t JOIN projects p ON p.id=t.project_id JOIN brands b ON b.client_id=p.client_id WHERE t.posted_on BETWEEN $1 AND $2 AND t.status='done' AND t.posted_at IS NOT NULL AND ${visible(user, 'p')} ORDER BY t.created_at`, [from, to])).rows;
const build = (b, date, row, veiled, out = []) => {
  const videos = out.filter(v => v.brand_id === b.id && v.day === date).map(({ id, title, kind }) => ({ id, title, kind }));
  const live = (b.orion?.posts || []).filter(p => lahoreDay(p.at) === date).map(({ type, caption, url, views, at }) => ({ type, caption, url, views, at }));
  const planned = b.posting_days.includes(weekday(date));
  if (!row && !live.length && !videos.length && !(planned && b.is_active && b.client_status !== 'inactive' && date >= b.since)) return null;
  const checks = { ...(row?.checks || {}) };
  if (live.length && !('live' in checks)) checks.live = { done: true, by: 'ORION', at: live[0].at }; // ORION saw it on Instagram
  for (const [k, c] of Object.entries(checks)) if (c?.by && veiled.has(c.by)) checks[k] = { ...c, by: 'Private' };
  return { brand_id: b.id, date, planned: planned || !!row, status: row?.status || 'planned', title: row?.title || '', note: row?.note || '', post_url: row?.post_url || '', checks, live, videos };
};

router.use(auth, staff);
router.get('/coming', route(async (req, res) => res.json(await require('../lib/progress').coming(req.user))));
router.get('/', route(async (req, res) => {
  const { from } = req.query, n = Math.min(42, Math.max(1, Number(req.query.days) || 7));
  if (!isDay(from)) fail(400, 'Choose a week');
  const dates = Array.from({ length: n }, (_, i) => plus(from, i));
  const [brands, saved, checklist, veiled, out] = await Promise.all([rows(req.user), pool.query('SELECT * FROM posting WHERE post_date BETWEEN $1 AND $2', [from, dates[n - 1]]).then(r => r.rows), getSetting('posting_checklist', CHECKLIST), hiddenNames(req.user), wentOut(req.user, from, dates[n - 1])]);
  res.json({ checklist, slots: dates.flatMap(d => brands.map(b => build(b, d, saved.find(s => s.brand_id === b.id && s.post_date === d), veiled, out)).filter(Boolean)) });
}));
router.put('/checklist', requireRole('admin'), route(async (req, res) => {
  const items = (Array.isArray(req.body.items) ? req.body.items : []).filter(i => !blank(i?.label)).slice(0, 15)
    .map(i => ({ id: /^[\w-]{1,40}$/.test(i.id || '') ? i.id : `c${require('crypto').randomUUID().slice(0, 8)}`, label: String(i.label).trim().slice(0, 80) }));
  if (!items.length) fail(400, 'Keep at least one step');
  if (new Set(items.map(i => i.id)).size !== items.length) fail(400, 'Two steps are the same');
  await setSetting('posting_checklist', items); res.json(items);
}));

const slot = async (user, brandId, date) => { const b = await one(user, brandId); return build(b, date, (await pool.query('SELECT * FROM posting WHERE brand_id=$1 AND post_date=$2', [b.id, date])).rows[0], await hiddenNames(user), await wentOut(user, date, date)); };
router.put('/:brand/:date', route(async (req, res) => {
  const { date } = req.params, b = await one(req.user, req.params.brand);
  if (!isDay(date)) fail(400, 'That date is not valid');
  const { sets, values } = changes(req.body, { status: { required: true }, title: {}, note: {}, post_url: { link: true } });
  const steps = await getSetting('posting_checklist', CHECKLIST), before = await slot(req.user, b.id, date);
  const patch = Object.fromEntries(Object.entries(req.body.checks || {}).filter(([k]) => ['ready', 'live'].includes(k) || steps.some(s => s.id === k)) // ready is asked before the day; live alone means posted, the other steps are extras
    .map(([k, v]) => [k, v ? { done: true, by: req.user.name, at: new Date().toISOString() } : { done: false }]));
  await pool.query('INSERT INTO posting (brand_id,post_date) VALUES ($1,$2) ON CONFLICT DO NOTHING', [b.id, date]);
  // merged inside the database, so two people ticking at once both count
  await pool.query(`UPDATE posting SET ${[...sets, `checks=checks||$${values.length + 1}::jsonb`, 'updated_at=NOW()']} WHERE brand_id=$${values.length + 2} AND post_date=$${values.length + 3}`, [...values, JSON.stringify(patch), b.id, date]);
  const now = await slot(req.user, b.id, date), full = (s) => !!s?.checks.live?.done;
  if (full(now) && !full(before)) await log(req.user, 'posting_done', 'brand', b.id, { title: `${b.name}, ${date}` }, !!b.is_private);
  res.json(now);
}));
router.post('/:brand/:date/move', route(async (req, res) => {
  const { date } = req.params, { to } = req.body, b = await one(req.user, req.params.brand);
  if (!isDay(date) || !isDay(to) || to === date) fail(400, 'Choose another day');
  if ((await pool.query(`SELECT 1 FROM posting WHERE brand_id=$1 AND post_date=$2 AND status='planned'`, [b.id, to])).rowCount) fail(409, `${b.name} already has a post that day`);
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('INSERT INTO posting (brand_id,post_date) VALUES ($1,$2) ON CONFLICT DO NOTHING', [b.id, date]);
    const old = (await db.query('SELECT * FROM posting WHERE brand_id=$1 AND post_date=$2 FOR UPDATE', [b.id, date])).rows[0];
    await db.query(`INSERT INTO posting (brand_id,post_date,title,note,post_url,checks) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (brand_id,post_date) DO UPDATE SET status='planned',title=$3,note=$4,post_url=$5,checks=$6,updated_at=NOW()`, [b.id, to, old.title, old.note, old.post_url, JSON.stringify(old.checks)]);
    await db.query('UPDATE tasks SET posted_on=$3 WHERE posted_on=$2 AND post_id IS NULL AND project_id IN (SELECT p.id FROM projects p JOIN brands b ON b.client_id=p.client_id WHERE b.id=$1)', [b.id, date, to]);
    await db.query(`UPDATE posting SET status='skipped',title=NULL,note=NULL,post_url=NULL,checks='{}',updated_at=NOW() WHERE id=$1`, [old.id]);
    await db.query('COMMIT');
  } catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; } finally { db.release(); }
  res.json({ ok: true });
}));
module.exports = router;
module.exports.build = build;
