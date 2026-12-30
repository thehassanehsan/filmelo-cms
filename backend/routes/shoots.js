// Shooting days. A shoot belongs to a brand and holds videos. Each video is the same task that sits on the brand's board,
// so marking it shot here moves it there too.
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { visible, privateFlag, person, named, initialled, log, notify } = require('../lib/access');
const { monthFor } = require('../lib/months');
const { footage, SETS } = require('../lib/stages');
const tasks = require('./tasks');

router.use(auth, staff);
const admin = requireRole('admin'), uuid = (v) => /^[0-9a-f-]{36}$/i.test(v || '');
const isDay = (d) => /^\d{4}-\d\d-\d\d$/.test(d || '') && !Number.isNaN(Date.parse(d)) && new Date(d).toISOString().slice(0, 10) === d;
const FIELDS = { title: { required: true, label: 'Name' }, day: { required: true, label: 'Day' }, start_time: {}, place: {}, note: {}, footage_link: { link: true } };
const list = async (user, where = 'TRUE', params = []) => {
  const s = (await pool.query(`SELECT s.id,s.title,s.day,s.start_time,s.place,s.note,s.footage_link,s.people,s.client_id,c.company_name AS brand_name,c.industry,c.color,b.id AS brand_id,b.orion->>'picture' AS picture${privateFlag(user, 'c')}
    FROM shoots s JOIN clients c ON c.id=s.client_id LEFT JOIN brands b ON b.client_id=c.id WHERE ${visible(user, 'c')} AND ${where} ORDER BY s.day,s.start_time NULLS LAST,s.created_at`, params)).rows;
  if (!s.length) return [];
  const v = (await pool.query(`SELECT t.id,t.shoot_id,t.title,t.status,(t.status='done' AND t.posted_at IS NOT NULL) AS posted,${footage()} AS footage,t.shot_at IS NOT NULL AS was_shot,t.uploaded_at IS NOT NULL AS was_uploaded,t.kind,t.project_id,p.title AS project_title,(SELECT k.id FROM cards k WHERE k.project_id=t.project_id) AS card_id,t.assigned_to,${named(user)} AS assignee_name,${initialled(user)} AS assignee_initials
    FROM tasks t LEFT JOIN projects p ON p.id=t.project_id LEFT JOIN users u ON u.id=t.assigned_to WHERE t.shoot_id=ANY($1) AND ${visible(user, 'p')} ORDER BY t.shoot_pos,t.created_at`, [s.map(x => x.id)])).rows;
  const crew = (await pool.query(`SELECT u.id,u.name,u.avatar_initials FROM users u WHERE u.id=ANY($1) AND ${person(user)}`, [[...new Set(s.flatMap(x => x.people))]])).rows;
  return s.map(({ people, brand_id, brand_name, industry, color, picture, ...x }) => ({ ...x, brand: { id: brand_id, name: brand_name, industry, color, picture }, crew: crew.filter(u => people.includes(u.id)), on_it: people.includes(user.id), videos: v.filter(t => t.shoot_id === x.id).map(({ shoot_id, ...t }) => t) }));
};
const one = async (user, id) => (uuid(id) && (await list(user, 's.id=$1', [id]))[0]) || fail(404, 'That shoot is no longer here');
const dayWords = (d) => new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const clock = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
const words = (s) => [dayWords(s.day), clock(s.start_time), s.place].filter(Boolean).join(', ');
// The team hears about a shoot, unless it's for a client they aren't allowed to know of
const tell = async (req, s, ids, title, body) => { const hidden = (await pool.query('SELECT is_hidden FROM clients WHERE id=$1', [s.client_id])).rows[0]?.is_hidden;
  for (const id of new Set(ids)) if (id !== req.user.id && (!hidden || (await pool.query('SELECT 1 FROM users WHERE id=$1 AND is_super', [id])).rowCount)) await notify(id, title, body, 'task', `shoots?shoot=${s.id}`); };
const team = async (user, ids) => (await pool.query(`SELECT u.id FROM users u WHERE u.id=ANY($1) AND u.role<>'client' AND u.is_active AND ${person(user)}`, [(Array.isArray(ids) ? ids : []).filter(uuid)])).rows.map(r => r.id);
const check = (b) => {
  if ('day' in b && !isDay(b.day)) fail(400, 'Choose the day');
  if (!blank(b.start_time) && !/^([01]\d|2[0-3]):[0-5]\d$/.test(b.start_time)) fail(400, 'That time is not valid');
  for (const [k, n] of [['title', 200], ['place', 200], ['note', 4000]]) if (typeof b[k] === 'string' && b[k].length > n) fail(400, 'That text is too long');
};

router.get('/', route(async (req, res) => {
  const { from, to, client } = req.query; if (!isDay(from) || !isDay(to)) fail(400, 'Choose the days');
  if (client && !uuid(client)) fail(400, 'Choose a brand');
  res.json(await list(req.user, `s.day BETWEEN $1 AND $2${client ? ' AND s.client_id=$3' : ''}`, client ? [from, to, client] : [from, to]));
}));
router.get('/:id', route(async (req, res) => res.json(await one(req.user, req.params.id))));

// The project a new video lands on: this brand's project for the month of the shoot
const projects = async (user, client) => (await pool.query(`SELECT p.id,p.title,p.orion_title,p.status FROM projects p JOIN clients c ON c.id=p.client_id WHERE p.client_id=$1 AND p.archived_at IS NULL AND ${visible(user, 'p', 'c')} ORDER BY p.status='completed',COALESCE(p.due_date,p.created_at::date) DESC,p.created_at DESC LIMIT 14`, [client])).rows;
const home = async (user, s) => { const l = await projects(user, s.client_id); return l.find(p => monthFor(p) === Number(s.day.slice(5, 7)) - 1)?.id || null; };
const add = async (req, s, { titles = [], ids = [], project, assigned_to }) => {
  const names = titles.map(x => String(x || '').trim().slice(0, 255)).filter(Boolean).slice(0, 60);
  const to = project === undefined ? await home(req.user, s) : project || null, own = await projects(req.user, s.client_id);
  if (to && !own.some(p => p.id === to)) fail(400, 'That project belongs to another brand');
  if (names.length && !to && (await pool.query('SELECT 1 FROM clients WHERE id=$1 AND is_hidden', [s.client_id])).rowCount) fail(400, 'Choose a project for these videos first'); // a private brand's video never floats around without it
  let at = (await pool.query('SELECT COALESCE(MAX(shoot_pos),0)::int AS n FROM tasks WHERE shoot_id=$1', [s.id])).rows[0].n;
  for (const title of names) { // the same name on that project is the same video
    const twin = to && (await pool.query(`SELECT id FROM tasks WHERE project_id=$1 AND kind<>'static' AND lower(trim(title))=lower($2) LIMIT 1`, [to, title])).rows[0];
    const id = twin?.id || (await tasks.create(req, { title, project_id: to, assigned_to: assigned_to || null })).id;
    await pool.query('UPDATE tasks SET shoot_id=$1,shoot_pos=$2 WHERE id=$3', [s.id, ++at, id]);
  }
  for (const id of ids.filter(uuid).slice(0, 100)) await pool.query(`UPDATE tasks t SET shoot_id=$1,shoot_pos=$2 FROM projects p WHERE t.id=$3 AND p.id=t.project_id AND p.client_id=$4 AND t.kind<>'static' AND ${visible(req.user, 'p')}`, [s.id, ++at, id, s.client_id]);
};

router.post('/', admin, route(async (req, res) => {
  const b = { ...req.body }; check(b); if (!isDay(b.day)) fail(400, 'Choose the day');
  const c = uuid(b.client_id) && (await pool.query(`SELECT c.id,c.company_name,c.is_hidden FROM clients c WHERE c.id=$1 AND ${visible(req.user, 'c')}`, [b.client_id])).rows[0] || fail(400, 'Choose a brand');
  if (blank(b.title)) b.title = `Shooting of ${c.company_name}`.slice(0, 200);
  const { sets, values } = changes(b, FIELDS), cols = sets.map(s => s.split('=')[0]), crew = await team(req.user, b.people);
  cols.push('client_id', 'people', 'created_by'); values.push(c.id, crew, req.user.id);
  const id = (await pool.query(`INSERT INTO shoots (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  let s = await one(req.user, id);
  try { await add(req, s, { titles: Array.isArray(b.videos) ? b.videos : [], ids: Array.isArray(b.ids) ? b.ids : [], project: 'project_id' in b ? b.project_id : undefined }); } catch (e) { await pool.query('DELETE FROM shoots WHERE id=$1', [id]); throw e; }
  s = await one(req.user, id);
  await log(req.user, 'create_shoot', 'client', c.id, { title: s.title }, !!c.is_hidden);
  await tell(req, s, crew, 'You’re on a shoot', `${s.title}, ${words(s)}`);
  res.status(201).json(s);
}));
router.put('/:id', admin, route(async (req, res) => {
  const old = await one(req.user, req.params.id), b = req.body; check(b);
  const { sets, values } = changes(b, FIELDS), was = old.crew.map(u => u.id); let added = [];
  if ('people' in b) { const crew = await team(req.user, b.people); values.push(crew); sets.push(`people=$${values.length}`); added = crew.filter(x => !was.includes(x)); }
  if (sets.length) await pool.query(`UPDATE shoots SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, old.id]);
  const s = await one(req.user, old.id);
  await tell(req, s, added, 'You’re on a shoot', `${s.title}, ${words(s)}`);
  if (s.day !== old.day || s.start_time !== old.start_time) await tell(req, s, s.crew.map(u => u.id).filter(x => !added.includes(x)), 'A shoot has moved', `${s.title} is now ${words(s)}`);
  res.json(s);
}));
router.delete('/:id', admin, route(async (req, res) => { // its videos stay on their boards
  const s = await one(req.user, req.params.id); await pool.query('DELETE FROM shoots WHERE id=$1', [s.id]);
  await log(req.user, 'delete_shoot', 'client', s.client_id, { title: s.title }, !!s.is_private); res.json({ ok: true });
}));

// What can be put on this shoot: the brand's projects, and their videos that still have to be filmed
router.get('/:id/choices', admin, route(async (req, res) => {
  const s = await one(req.user, req.params.id), p = await projects(req.user, s.client_id);
  const v = (await pool.query(`SELECT t.id,t.title,t.project_id,o.day AS shoot_day FROM tasks t LEFT JOIN shoots o ON o.id=t.shoot_id WHERE t.project_id=ANY($1) AND t.kind<>'static' AND t.status='todo' AND t.shot_at IS NULL AND t.shoot_id IS DISTINCT FROM $2 ORDER BY t.orion_pos NULLS LAST,t.created_at`, [p.map(x => x.id), s.id])).rows;
  res.json({ home: await home(req.user, s), projects: p.map(({ orion_title, ...x }) => ({ ...x, videos: v.filter(t => t.project_id === x.id).map(({ project_id, ...t }) => t) })) });
}));
router.post('/:id/videos', admin, route(async (req, res) => {
  const s = await one(req.user, req.params.id), b = req.body, titles = Array.isArray(b.titles) ? b.titles : [], ids = Array.isArray(b.ids) ? b.ids : [];
  if (!titles.some(t => !blank(t)) && !ids.length) fail(400, 'What is the video called?');
  await add(req, s, { titles, ids, project: 'project_id' in b ? b.project_id : undefined, assigned_to: b.assigned_to });
  res.json(await one(req.user, s.id));
}));
router.delete('/:id/videos/:task', admin, route(async (req, res) => {
  const s = await one(req.user, req.params.id), t = s.videos.find(v => v.id === req.params.task) || fail(404, 'That video is no longer here');
  if (!t.project_id) await pool.query(`DELETE FROM tasks WHERE id=$1 AND project_id IS NULL AND assigned_to IS NULL AND status='todo'`, [t.id]); // it lived nowhere else
  await pool.query('UPDATE tasks SET shoot_id=NULL WHERE id=$1', [t.id]);
  res.json(await one(req.user, s.id));
}));

// Shot and uploaded are ticked by whoever is on the shoot, or an admin. A video already being edited is never pulled back.
router.put('/:id/stage', route(async (req, res) => {
  const s = await one(req.user, req.params.id), { stage, ids } = req.body;
  if (req.user.role !== 'admin' && !s.on_it) fail(403, 'Only people on this shoot can change that');
  if (!SETS[stage]) fail(400, 'Choose shot or uploaded');
  const want = s.videos.filter(v => v.status === 'todo' && (!Array.isArray(ids) || ids.includes(v.id)));
  if (want.length) await pool.query(`UPDATE tasks SET ${SETS[stage]},updated_at=NOW() WHERE id=ANY($1) AND status='todo'`, [want.map(v => v.id)]);
  if (stage === 'uploaded') await tasks.footageIn(req, want.filter(v => v.footage !== 'uploaded').map(v => v.id));
  res.json(await one(req.user, s.id));
}));
module.exports = router;
