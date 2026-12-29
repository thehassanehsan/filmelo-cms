const router = require('express').Router();
const { leftover } = require('../lib/months');
const { footage, SETS } = require('../lib/stages');
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const portal = require('../lib/portal');
const drive = require('../lib/drivefiles');
const { current, visible, privateFlag, person, named, initialled, canSeeProject, log, notify } = require('../lib/access');

const FIELDS = { title: { required: true, label: 'Title' }, description: {}, notes: {}, project_id: {}, assigned_to: {}, status: { empty: 'todo' }, priority: { empty: 'medium' }, due_date: {}, tags: { empty: [] }, monetary_value: { empty: 0 }, planned_for: {}, kind: { empty: 'video' }, drive_link: {} };
// What someone may change on their own task. Dates, pay and ownership stay with admins.
const OWN = { status: { empty: 'todo' }, planned_for: {}, drive_link: {} };

const EARNED = `CASE WHEN t.status<>'done' OR COALESCE(t.monetary_value,0)=0 THEN 0
  WHEN t.due_date IS NULL OR (COALESCE(t.completed_at,NOW())::date-t.due_date)<=0 THEN t.monetary_value
  WHEN (COALESCE(t.completed_at,NOW())::date-t.due_date)=1 THEN ROUND(t.monetary_value*0.5,2)
  WHEN (COALESCE(t.completed_at,NOW())::date-t.due_date)=2 THEN ROUND(t.monetary_value*0.25,2) ELSE 0 END`;
const JOINS = `FROM tasks t LEFT JOIN projects p ON p.id=t.project_id LEFT JOIN clients cl ON cl.id=p.client_id LEFT JOIN shoots sh ON sh.id=t.shoot_id LEFT JOIN clients sc ON sc.id=sh.client_id LEFT JOIN users u ON u.id=t.assigned_to LEFT JOIN users cr ON cr.id=t.created_by`;
const cols = (user) => `t.*, p.title AS project_title, p.client_id, COALESCE(cl.company_name,sc.company_name) AS client_name, COALESCE(cl.color,sc.color) AS client_color, ${footage()} AS footage, CASE WHEN sh.id IS NOT NULL THEN json_build_object('id',sh.id,'title',sh.title,'day',sh.day,'client_id',sh.client_id,'footage_link',sh.footage_link) END AS shoot, ${named(user)} AS assignee_name, ${initialled(user)} AS assignee_initials, ${named(user, 'cr')} AS creator_name, (SELECT k.id FROM cards k WHERE k.project_id=t.project_id) AS card_id, ${leftover('t', 'p')} AS leftover, (t.status='done' AND t.posted_at IS NOT NULL) AS posted, (SELECT json_build_object('id',po.id,'day',po.posted_on,'type',po.type,'caption',left(po.caption,160),'url',po.url,'picture',po.picture,'views',po.stats->'views') FROM posts po WHERE po.id=t.post_id) AS post`;

const fetch = async (user, where = 'TRUE', params = [], any = false) => {
  const mine = user.role === 'admin' || any ? 'TRUE' : `t.assigned_to='${user.id}'`;
  const r = await pool.query(`SELECT ${cols(user)}, ${EARNED} AS earned${privateFlag(user, 'p', 'cl', 'sc')} ${JOINS} WHERE ${visible(user, 'p', 'cl', 'sc')} AND ${mine} AND ${where}
    ORDER BY CASE t.priority WHEN 'urgent' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 ELSE 4 END, t.due_date ASC NULLS LAST, t.orion_pos ASC NULLS FIRST, t.created_at DESC`, params);
  return r.rows;
};
const one = async (user, id) => (await fetch(user, 't.id=$1', [id]))[0] || fail(404, 'Task not found');
// Somebody mentioned in a task's comments may read it and answer, even when it isn't theirs. Nothing else, and never the pay.
const seen = async (user, id) => {
  if (user.role === 'admin') return { ...(await one(user, id)), mine: true };
  const t = (await fetch(user, 't.id=$1', [id], true))[0];
  if (t?.assigned_to === user.id) return { ...t, mine: true };
  if (!t || !(await pool.query('SELECT 1 FROM task_comments WHERE task_id=$1 AND $2=ANY(mentions) LIMIT 1', [t.id, user.id])).rowCount) fail(404, 'Task not found');
  const { monetary_value, earned, ...open } = t; return { ...open, mine: false };
};

router.use(auth, staff);

// Pay must always add up, so work on private projects stays in the sum with its names removed
router.get('/earnings/:userId', route(async (req, res) => {
  if (req.user.role !== 'admin' && req.params.userId !== req.user.id) fail(403, 'You can only see your own earnings');
  if (!(await pool.query(`SELECT 1 FROM users u WHERE u.id=$1 AND ${person(req.user)}`, [req.params.userId])).rowCount) fail(404, 'Not found');
  const r = await pool.query(`SELECT ${cols(req.user)}, (NOT (${visible(req.user, 'p', 'cl', 'sc')})) AS masked,
    CASE WHEN t.status='done' AND t.due_date IS NOT NULL THEN GREATEST(0,(COALESCE(t.completed_at,NOW())::date-t.due_date)) ELSE 0 END AS days_late, ${EARNED} AS earned
    ${JOINS} WHERE t.assigned_to=$1 ORDER BY t.updated_at DESC`, [req.params.userId]);
  res.json(r.rows.map(({ masked, ...t }) => masked ? { id: t.id, title: 'Private work', status: t.status, due_date: t.due_date, completed_at: t.completed_at, monetary_value: t.monetary_value, earned: t.earned, days_late: t.days_late } : t));
}));

router.get('/', route(async (req, res) => {
  const where = [current(req.user, 'p', 'cl')], params = [];
  for (const k of ['project_id', 'assigned_to', 'status']) if (req.query[k]) { params.push(req.query[k]); where.push(`t.${k}=$${params.length}`); }
  res.json(await fetch(req.user, where.join(' AND '), params));
}));
// Videos of one brand that aren't linked to a post yet, finished ones first
router.get('/made', requireRole('admin'), route(async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.query.brand || '')) fail(400, 'Choose a brand');
  res.json((await pool.query(`SELECT t.id,t.title,t.kind,t.status,(t.status='done' AND t.posted_at IS NOT NULL) AS posted,p.title AS project_title FROM tasks t JOIN projects p ON p.id=t.project_id JOIN clients cl ON cl.id=p.client_id JOIN brands b ON b.client_id=cl.id
    WHERE b.id=$1 AND ${visible(req.user, 'p', 'cl', 'b')} AND p.archived_at IS NULL AND NOT (t.status='done' AND t.posted_at IS NOT NULL AND t.posted_on IS NOT NULL) ORDER BY t.status='done' DESC,p.created_at DESC,t.orion_pos NULLS LAST,t.created_at LIMIT 150`, [req.query.brand])).rows);
}));
router.get('/:id', route(async (req, res) => {
  const t = await seen(req.user, req.params.id);
  const c = await pool.query(`SELECT tc.*, COALESCE(${named(req.user)},'Former member') AS user_name, ${initialled(req.user)} AS avatar_initials FROM task_comments tc LEFT JOIN users u ON u.id=tc.user_id WHERE tc.task_id=$1 ORDER BY tc.created_at`, [t.id]);
  const viewers = req.user.role === 'admin' ? (await pool.query(`SELECT u.id,u.name FROM task_viewers v JOIN project_viewers pv ON pv.user_id=v.user_id AND pv.project_id=$2 JOIN users u ON u.id=v.user_id WHERE v.task_id=$1 AND ${person(req.user)} AND ${req.user.sees_private ? 'TRUE' : 'NOT EXISTS (SELECT 1 FROM clients h WHERE h.user_id=u.id AND h.is_hidden)'} ORDER BY u.name`, [t.id, t.project_id])).rows : undefined;
  res.json({ ...t, comments: c.rows, viewers });
}));

const seenBy = async (req, t) => !t.is_private && await canSeeProject({ sees_private: false }, t.project_id); // no message about work others aren't allowed to know of
const day = (d) => new Date(`${String(d).slice(0, 10)}T00:00:00Z`).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const tell = async (req, t) => {
  if (!t.assigned_to || t.assigned_to === req.user.id) return;
  if (await seenBy(req, t)) await notify(t.assigned_to, 'New task for you', `${t.title}${t.client_name ? ` for ${t.client_name}` : ''}${t.due_date ? `, due ${day(t.due_date)}` : ''}`, 'task', `tasks?task=${t.id}`);
};
// Ready for a look: whoever gave the task, or else every admin. Sent back or approved: the person doing it.
const moved = async (req, t, from) => {
  if (t.status === from || !(await seenBy(req, t))) return;
  const name = req.user.is_hidden ? 'Someone' : req.user.name;
  if (t.status === 'review') {
    const maker = t.created_by && (await pool.query(`SELECT id FROM users WHERE id=$1 AND role='admin' AND is_active`, [t.created_by])).rows;
    const to = maker?.length ? maker : (await pool.query(`SELECT id FROM users WHERE role='admin' AND is_active`)).rows;
    for (const a of to) if (a.id !== req.user.id) await notify(a.id, 'Ready for review', `${t.title}${t.client_name ? ` for ${t.client_name}` : ''}, from ${name}`, 'task', `tasks?task=${t.id}`);
  } else if (from === 'review' && t.assigned_to && t.assigned_to !== req.user.id)
    await notify(t.assigned_to, t.status === 'done' ? (Number(t.earned) ? `Approved, +${Number(t.earned).toLocaleString('en-US')}` : 'Approved') : 'Changes needed', t.title, 'task', `tasks?task=${t.id}`);
};

// The footage is in, so whoever edits can begin. One message for several videos.
const footageIn = async (req, ids) => {
  const by = new Map(); for (const t of ids.length ? await fetch(req.user, 't.id=ANY($1)', [ids], true) : []) if (t.assigned_to && t.assigned_to !== req.user.id && await seenBy(req, t)) by.set(t.assigned_to, [...(by.get(t.assigned_to) || []), t]);
  for (const [id, l] of by) await notify(id, l.length === 1 ? 'Footage is uploaded, you can start' : `Footage for ${l.length} videos is uploaded`, `${l[0].client_name ? `${l[0].client_name}: ` : ''}${l.slice(0, 4).map(t => t.title).join(', ')}${l.length > 4 ? ' and more' : ''}`, 'task', l.length === 1 ? `tasks?task=${l[0].id}` : 'tasks');
};

// Someone with a flat rate brings it to every task they are given. An amount typed for that task always wins.
const rateOf = async (id) => id ? Number((await pool.query('SELECT flat_rate FROM users WHERE id=$1', [id])).rows[0]?.flat_rate) || 0 : 0;
const OUT = 'posted_at=COALESCE(posted_at,NOW())';
// Posted is finished plus one more fact: when it went out
const staged = (body) => {
  if (!('status' in body)) return null; const to = body.status || 'todo';
  if (to === 'posted') { body.status = 'done'; return [OUT]; }
  if (['shot', 'uploaded'].includes(to)) body.status = 'todo';
  return ['posted_at=NULL', 'post_id=NULL', 'posted_on=NULL', ...(SETS[to] || [])];
};
// The finished video lives on Google Drive. Only a link to one file there is taken.
const linked = (body) => { if (!('drive_link' in body)) return false; const s = blank(body.drive_link) ? null : String(body.drive_link).trim(); if (s) { let u; try { u = new URL(s); } catch { fail(400, 'Paste a Google Drive link'); } if (!['https:', 'http:'].includes(u.protocol) || !/^(drive|docs)\.google\.com$/.test(u.hostname)) fail(400, 'Paste a Google Drive link'); if (/\/folders\//.test(u.pathname)) fail(400, 'That’s a folder. Open the video in Drive and copy its own link.'); if (!drive.idFrom(s)) fail(400, 'That link doesn’t point to a file. In Drive, press Share, then Copy link.'); } body.drive_link = s; return true; };
const kinds = (body) => { if ('kind' in body && !['video', 'static', null, ''].includes(body.kind)) fail(400, 'Choose video or static post'); };
const create = async (req, given) => {
  const body = { ...given }; kinds(body); linked(body); const step = body.status, sets0 = staged(body), out = sets0?.[0] === OUT;
  if (blank(body.title)) fail(400, 'Title required');
  if (blank(body.monetary_value)) body.monetary_value = await rateOf(body.assigned_to);
  if (!(await canSeeProject(req.user, body.project_id || null))) fail(400, 'That project no longer exists');
  const { sets, values } = changes(body, FIELDS), cols = sets.map(s => s.split('=')[0]);
  cols.push('created_by', 'completed_at', 'posted_at', 'shot_at', 'uploaded_at'); values.push(req.user.id, body.status === 'done' ? new Date() : null, out ? new Date() : null, ['shot', 'uploaded'].includes(step) ? new Date() : null, step === 'uploaded' ? new Date() : null);
  const id = (await pool.query(`INSERT INTO tasks (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  const t = await one(req.user, id);
  await log(req.user, 'create_task', 'task', id, { title: t.title }, !!t.is_private);
  if (t.drive_link) { portal.look(t.id, t.drive_link).catch(() => {}); await portal.settle(); }
  await tell(req, t);
  return t;
};
router.post('/', requireRole('admin'), route(async (req, res) => res.status(201).json(await create(req, req.body))));
// Several videos to one person in one go, with one message instead of ten
router.put('/give', requireRole('admin'), route(async (req, res) => {
  const ids = [...new Set(Array.isArray(req.body.ids) ? req.body.ids : [])].filter(x => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 100), to = req.body.assigned_to || null;
  if (!ids.length) fail(400, 'Choose the videos first');
  if (to && !(await pool.query(`SELECT 1 FROM users u WHERE u.id=$1 AND u.role<>'client' AND u.is_active AND ${person(req.user)}`, [to])).rowCount) fail(400, 'Choose someone from the team');
  const rate = await rateOf(to), list = (await fetch(req.user, 't.id=ANY($1)', [ids])).filter(t => t.assigned_to !== to), told = [];
  for (const t of list) {
    const was = await rateOf(t.assigned_to), pay = rate || (was && was === Number(t.monetary_value) ? 0 : t.monetary_value);
    await pool.query('UPDATE tasks SET assigned_to=$1,monetary_value=$2,updated_at=NOW() WHERE id=$3', [to, pay, t.id]);
    if (await seenBy(req, t)) told.push(t);
  }
  if (to && to !== req.user.id && told.length) await notify(to, told.length === 1 ? 'New task for you' : `${told.length} new tasks for you`, told.length === 1 ? told[0].title : `${told[0].client_name ? `${told[0].client_name}: ` : ''}${told.slice(0, 4).map(t => t.title).join(', ')}${told.length > 4 ? ' and more' : ''}`, 'task', told.length === 1 ? `tasks?task=${told[0].id}` : 'tasks');
  res.json({ changed: list.length });
}));
// The open board: anyone on the team takes a free video for themselves. Whoever is first has it; it is never shared by two.
const OPEN = (user) => `SELECT t.id FROM tasks t JOIN projects p ON p.id=t.project_id JOIN clients cl ON cl.id=p.client_id WHERE t.id=$1 AND ${visible(user, 'p', 'cl')} AND ${current(user, 'p', 'cl')}`;
router.post('/:id/take', route(async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id) || !(await pool.query(OPEN(req.user), [req.params.id])).rowCount) fail(404, 'That video is no longer here');
  const rate = await rateOf(req.user.id);
  const r = await pool.query(`UPDATE tasks SET assigned_to=$2,monetary_value=CASE WHEN $3::numeric>0 THEN $3::numeric ELSE monetary_value END,updated_at=NOW() WHERE id=$1 AND assigned_to IS NULL AND status IN ('todo','in_progress') RETURNING id`, [req.params.id, req.user.id, rate]);
  if (!r.rowCount) {
    const who = (await pool.query(`SELECT t.status,t.assigned_to,${named(req.user)} AS name FROM tasks t LEFT JOIN users u ON u.id=t.assigned_to WHERE t.id=$1`, [req.params.id])).rows[0];
    if (who?.assigned_to !== req.user.id) fail(409, who?.assigned_to ? `${who.name.split(' ')[0]} already has this one` : 'This one is already made');
  }
  const t = await one(req.user, req.params.id);
  if (r.rowCount) await log(req.user, 'take_task', 'task', t.id, { title: t.title }, !!t.is_private);
  res.json(t);
}));
router.post('/:id/drop', route(async (req, res) => {
  const t = await one(req.user, req.params.id);
  if (t.assigned_to !== req.user.id) fail(403, 'This one isn’t yours');
  if (!['todo', 'in_progress'].includes(t.status) || !t.client_id) fail(400, 'This one can’t be put back any more');
  const rate = await rateOf(req.user.id);
  await pool.query(`UPDATE tasks SET assigned_to=NULL,status='todo',planned_for=NULL,monetary_value=CASE WHEN monetary_value=$2::numeric THEN 0 ELSE monetary_value END,updated_at=NOW() WHERE id=$1 AND assigned_to=$3`, [t.id, rate, req.user.id]);
  await log(req.user, 'drop_task', 'task', t.id, { title: t.title }, !!t.is_private);
  res.json({ ok: true });
}));
router.put('/:id', route(async (req, res) => {
  const old = await one(req.user, req.params.id);
  if (req.user.role === 'admin' && 'assigned_to' in req.body && (req.body.assigned_to || null) !== old.assigned_to && !('monetary_value' in req.body)) {
    const [was, now] = [await rateOf(old.assigned_to), await rateOf(req.body.assigned_to)];
    if (now) req.body.monetary_value = now; else if (was && was === Number(old.monetary_value)) req.body.monetary_value = 0; // the last person's rate leaves with them
  }
  kinds(req.body); const video = linked(req.body) && req.body.drive_link !== old.drive_link, out = staged(req.body);
  const { sets, values } = changes(req.body, req.user.role === 'admin' ? FIELDS : OWN); if (out) sets.push(...out); if (video) sets.push('drive_open=NULL');
  if (req.user.role === 'admin' && 'project_id' in req.body && !(await canSeeProject(req.user, req.body.project_id || null))) fail(400, 'That project no longer exists');
  if (req.body.status === 'done' && old.status !== 'done' && !old.completed_at) sets.push('completed_at=NOW()');
  if (sets.length) await pool.query(`UPDATE tasks SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, old.id]);
  if ('project_id' in req.body && (req.body.project_id || null) !== old.project_id) await pool.query('DELETE FROM task_viewers WHERE task_id=$1', [old.id]); // it belongs to someone else now, so choose again
  if (video && req.body.drive_link) portal.look(old.id, req.body.drive_link).catch(() => {});
  if (video || out) await portal.settle();
  const t = await one(req.user, old.id);
  if (t.status === 'done' && old.status !== 'done') await log(req.user, 'finish_task', 'task', t.id, { title: t.title }, !!t.is_private);
  if (t.assigned_to !== old.assigned_to) await tell(req, t); else await moved(req, t, old.status);
  if (t.footage === 'uploaded' && old.footage !== 'uploaded') await footageIn(req, [t.id]);
  res.json(t);
}));
// Looks again whether everyone can open the video on Drive
router.post('/:id/look', route(async (req, res) => { const t = await one(req.user, req.params.id); res.json({ drive_open: t.drive_link ? await portal.look(t.id, t.drive_link) : null }); }));
// Which post this video went out as: a post from Instagram, or a day on the calendar. Linking also completes it, because it is out.
router.put('/:id/post', requireRole('admin'), route(async (req, res) => {
  const old = await one(req.user, req.params.id), { post_id, date } = req.body;
  if (!post_id && !date) { await pool.query('UPDATE tasks SET post_id=NULL,posted_on=NULL,posted_at=NULL,updated_at=NOW() WHERE id=$1', [old.id]); return res.json(await one(req.user, old.id)); }
  const brand = old.client_id && (await pool.query('SELECT id FROM brands WHERE client_id=$1 LIMIT 1', [old.client_id])).rows[0] || fail(400, 'Put it in a brand’s project first');
  const free = `NOT EXISTS (SELECT 1 FROM tasks o WHERE o.post_id=p.id AND o.id<>$2 AND o.status='done' AND o.posted_at IS NOT NULL)`; let post = null, day = null;
  if (post_id) {
    if (!/^[0-9a-f-]{36}$/i.test(post_id)) fail(404, 'That post is no longer here');
    post = (await pool.query(`SELECT p.id,p.posted_on,p.posted_at,${free} AS free FROM posts p WHERE p.id=$1 AND p.brand_id=$3`, [post_id, old.id, brand.id])).rows[0] || fail(404, 'That post is no longer here');
    if (!post.free) fail(409, 'Another video is already linked to that post');
    day = post.posted_on;
  } else {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || new Date(date).toISOString().slice(0, 10) !== date) fail(400, 'Choose the day it went out');
    if (date > new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10)) fail(400, 'That day hasn’t come yet');
    const on = (await pool.query(`SELECT p.id,p.posted_on,p.posted_at FROM posts p WHERE p.brand_id=$1 AND p.posted_on=$3 AND ${free}`, [brand.id, old.id, date])).rows;
    if (on.length === 1) post = on[0]; day = date;
  }
  const at = post?.posted_at || new Date(`${day}T07:00:00Z`);
  if (post) await pool.query('UPDATE tasks SET post_id=NULL WHERE post_id=$1 AND id<>$2', [post.id, old.id]);
  await pool.query(`UPDATE tasks SET post_id=$2,posted_on=$3,posted_at=$4,completed_at=COALESCE(CASE WHEN status='done' THEN completed_at END,LEAST($4::timestamptz,NOW())),status='done',updated_at=NOW() WHERE id=$1`, [old.id, post?.id || null, day, at]);
  // the calendar agrees: that day is posted
  await pool.query('INSERT INTO posting (brand_id,post_date) VALUES ($1,$2) ON CONFLICT DO NOTHING', [brand.id, day]);
  await pool.query(`UPDATE posting SET checks=checks||$3::jsonb,status='planned',updated_at=NOW() WHERE brand_id=$1 AND post_date=$2 AND COALESCE(checks->'live'->>'done','')<>'true'`, [brand.id, day, JSON.stringify({ live: { done: true, by: req.user.name, at: new Date().toISOString() } })]);
  await portal.settle();
  const t = await one(req.user, old.id);
  if (old.status !== 'done') { await log(req.user, 'finish_task', 'task', t.id, { title: t.title }, !!t.is_private); await moved(req, t, old.status); }
  res.json(t);
}));
router.delete('/:id', requireRole('admin'), route(async (req, res) => {
  const t = await one(req.user, req.params.id);
  await log(req.user, 'delete_task', 'task', t.id, { title: t.title }, !!t.is_private);
  if (t.orion_item) await pool.query('UPDATE projects SET orion_gone=array_append(orion_gone,$1) WHERE id=$2', [t.orion_item, t.project_id]);
  await pool.query('DELETE FROM tasks WHERE id=$1', [t.id]);
  res.json({ message: 'Deleted' });
}));
router.post('/:id/comments', route(async (req, res) => {
  if (blank(req.body.content)) fail(400, 'Write something first');
  const t = await seen(req.user, req.params.id), text = req.body.content.trim().slice(0, 5000), open = await seenBy(req, t);
  const asked = [...new Set(Array.isArray(req.body.mentions) ? req.body.mentions : [])].filter(x => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 20);
  // work others aren't allowed to know of can only call over the super admin
  const called = (await pool.query(`SELECT u.id,u.name FROM users u WHERE u.id=ANY($1) AND u.role<>'client' AND u.is_active AND ${person(req.user)}${open ? '' : ' AND u.is_super'}`, [asked])).rows.filter(u => text.toLowerCase().includes(`@${u.name.toLowerCase()}`)).map(u => u.id);
  const before = (await pool.query('SELECT DISTINCT user_id AS id FROM task_comments WHERE task_id=$1 AND user_id IS NOT NULL', [t.id])).rows.map(x => x.id);
  const r = await pool.query(`WITH n AS (INSERT INTO task_comments (task_id,user_id,content,mentions) VALUES ($1,$2,$3,$4) RETURNING *) SELECT n.*, u.name AS user_name, u.avatar_initials FROM n JOIN users u ON u.id=n.user_id`, [t.id, req.user.id, text, called]);
  const who = req.user.is_hidden ? 'Someone' : req.user.name, page = `tasks?task=${t.id}`, body = `${t.title}: ${text.slice(0, 120)}`;
  for (const id of called) if (id !== req.user.id) await notify(id, `${who} mentioned you`, body, 'task', page);
  // everyone already part of the talk: who has it, who gave it, and who wrote before
  if (open) for (const id of new Set([t.assigned_to, req.user.id === t.assigned_to ? t.created_by : null, ...before])) if (id && id !== req.user.id && !called.includes(id)) await notify(id, `${who} commented`, body, 'task', page);
  res.status(201).json(r.rows[0]);
}));
module.exports = router;
module.exports.EARNED = EARNED;
module.exports.create = create;
module.exports.footageIn = footageIn;
module.exports.EARNED = EARNED;
