const router = require('express').Router();
const portal = require('../lib/portal');
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { current, mine, visible, privateFlag, person, canSeeClient, log } = require('../lib/access');

const FIELDS = { title: { required: true, label: 'Title' }, description: {}, notes: {}, client_id: {}, status: { empty: 'active' }, priority: { empty: 'medium' }, start_date: {}, due_date: {}, budget: {}, spent: { empty: 0 }, drive_link: { link: true }, tags: { empty: [] } };
const fetch = async (user, where = 'TRUE', params = []) => {
  const scope = user.role === 'client' ? `EXISTS (SELECT 1 FROM project_viewers pv WHERE pv.project_id=p.id AND pv.user_id='${user.id}') AND ${visible(user, 'p')}`
    : user.role === 'professional' ? `${visible(user, 'p', 'c')} AND (${mine(user, 'p.client_id')} OR (p.client_id IS NULL AND (p.created_by='${user.id}' OR EXISTS (SELECT 1 FROM project_members m WHERE m.project_id=p.id AND m.user_id='${user.id}') OR EXISTS (SELECT 1 FROM tasks t WHERE t.project_id=p.id AND t.assigned_to='${user.id}'))))`
    : visible(user, 'p', 'c');
  const r = await pool.query(`SELECT p.*, c.company_name AS client_name, c.contact_name AS client_contact, c.color AS client_color${privateFlag(user, 'p', 'c')} FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE ${scope} AND ${where} ORDER BY p.created_at DESC`, params);
  for (const p of r.rows) {
    if (!user.sees_private) delete p.is_hidden;
    if (user.role !== 'admin') { delete p.budget; delete p.spent; }
    if (user.role === 'client') { for (const k of Object.keys(p)) if (/^orion_/.test(k) || ['notes', 'created_by', 'drive_link', 'client_contact', 'archived_at'].includes(k)) delete p[k]; }
  }
  if (user.role === 'client' && r.rows.length) { // the videos they were given; one that isn't completed yet has no link
    await portal.addFiles();
    const v = (await pool.query(`SELECT t.id,t.project_id,t.title,t.kind,CASE WHEN t.status<>'done' THEN 'making' WHEN t.posted_at IS NOT NULL THEN 'posted' ELSE 'ready' END AS stage,t.posted_on,CASE WHEN ${portal.finished()} THEN t.drive_link END AS video_link,CASE WHEN ${portal.finished()} THEN d.id END AS file_id,CASE WHEN t.status='done' AND t.posted_at IS NOT NULL THEN po.url END AS post_url FROM tasks t LEFT JOIN deliverables d ON d.task_id=t.id LEFT JOIN posts po ON po.id=t.post_id WHERE t.project_id=ANY($1) AND ${portal.given(user)} ORDER BY t.kind DESC,t.orion_pos NULLS LAST,t.created_at`, [r.rows.map(p => p.id)])).rows;
    for (const p of r.rows) p.videos = v.filter(x => x.project_id === p.id).map(({ project_id, ...x }) => x);
  }
  return r.rows;
};
const one = async (user, id) => (await fetch(user, 'p.id=$1', [id]))[0] || fail(404, 'Project not found');
const members = async (id, ids) => {
  for (const u of [...new Set(ids || [])]) await pool.query('INSERT INTO project_members (project_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [id, u]);
};

router.use(auth);
router.get('/', route(async (req, res) => res.json(await fetch(req.user, current(req.user, 'p', 'c')))));
router.get('/:id', route(async (req, res) => {
  const p = await one(req.user, req.params.id);
  const m = await pool.query(`SELECT u.id,u.name,u.role,u.avatar_initials,m.role AS project_role FROM project_members m JOIN users u ON u.id=m.user_id WHERE m.project_id=$1 AND ${person(req.user)}`, [p.id]);
  res.json({ ...p, members: m.rows });
}));

router.use(requireRole('admin'));
router.post('/', route(async (req, res) => {
  if (blank(req.body.title)) fail(400, 'Title required');
  if (!(await canSeeClient(req.user, req.body.client_id || null))) fail(400, 'That client no longer exists');
  if (req.body.client_id && (await pool.query('SELECT 1 FROM projects WHERE client_id=$1 AND archived_at IS NULL AND lower(trim(title))=lower(trim($2))', [req.body.client_id, req.body.title])).rowCount) fail(409, `This brand already has “${req.body.title.trim()}”`);
  const names = (l) => (Array.isArray(l) ? l : []).map(x => String(x || '').trim().slice(0, 255)).filter(Boolean).slice(0, 60);
  const { sets, values } = changes(req.body, FIELDS), cols = sets.map(s => s.split('=')[0]);
  const hidden = req.user.sees_private && req.body.is_hidden === true;
  cols.push('created_by', 'is_hidden'); values.push(req.user.id, hidden);
  const id = (await pool.query(`INSERT INTO projects (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  await members(id, [req.user.id, ...(req.body.member_ids || [])]);
  let n = 0; for (const [kind, list] of [['video', names(req.body.videos)], ['static', names(req.body.statics)]]) for (const title of list) await pool.query(`INSERT INTO tasks (title,project_id,kind,created_by,created_at) VALUES ($1,$2,$3,$4,NOW()+$5*INTERVAL '1 millisecond')`, [title, id, kind, req.user.id, n++]);
  await require('../lib/cards').addMissing();
  const p = await one(req.user, id);
  await log(req.user, 'create_project', 'project', id, { title: p.title }, !!p.is_private);
  res.status(201).json(p);
}));
router.put('/:id', route(async (req, res) => {
  await one(req.user, req.params.id);
  if ('client_id' in req.body && !(await canSeeClient(req.user, req.body.client_id || null))) fail(400, 'That client no longer exists');
  const { sets, values } = changes(req.body, FIELDS);
  if (sets.length) await pool.query(`UPDATE projects SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, req.params.id]);
  if (Array.isArray(req.body.member_ids)) {
    await pool.query(`DELETE FROM project_members m USING users u WHERE u.id=m.user_id AND m.project_id=$1 AND NOT (m.user_id=ANY($2::uuid[])) AND ${person(req.user)}`, [req.params.id, req.body.member_ids]);
    await members(req.params.id, req.body.member_ids);
  }
  res.json(await one(req.user, req.params.id));
}));
router.delete('/:id', route(async (req, res) => {
  const p = await one(req.user, req.params.id);
  await log(req.user, 'delete_project', 'project', p.id, { title: p.title }, !!p.is_private);
  // one that comes from Trello is put in the archive, or the next sync would bring it back
  await pool.query(p.orion_card ? 'UPDATE projects SET archived_at=NOW() WHERE id=$1' : 'DELETE FROM projects WHERE id=$1', [p.id]);
  res.json({ message: 'Project deleted' });
}));
module.exports = router;
