const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { current, visible, mine, privateFlag, named, canSeeClient, canSeeProject, log, notify } = require('../lib/access');

const FIELDS = { title: { required: true, label: 'Title' }, type: { empty: 'monthly' }, client_id: { required: true, label: 'Client' }, project_id: {}, content: { json: true, empty: {} }, summary: {}, period_start: {}, period_end: {}, status: { empty: 'draft' }, drive_link: { link: true } };
const fetch = async (user, where = 'TRUE', params = []) => {
  const scope = user.role === 'client' ? `c.user_id='${user.id}' AND r.status='published' AND ${visible(user, 'p')}` : `${visible(user, 'p', 'c')} AND (${mine(user, 'r.client_id')} OR r.created_by::text='${user.id}')`;
  return (await pool.query(`SELECT r.*, c.company_name AS client_name, p.title AS project_title, ${named(user)} AS created_by_name${privateFlag(user, 'p', 'c')}
    FROM reports r LEFT JOIN clients c ON c.id::text=r.client_id::text LEFT JOIN projects p ON p.id::text=r.project_id::text LEFT JOIN users u ON u.id::text=r.created_by::text WHERE ${scope} AND ${where} ORDER BY r.created_at DESC`, params)).rows;
};
const one = async (user, id) => (await fetch(user, 'r.id=$1', [id]))[0] || fail(404, 'Report not found');
const body = async (req) => {
  const b = { ...req.body };
  if (typeof b.content === 'string') { try { b.content = JSON.parse(b.content); } catch { b.content = {}; } }
  if ('client_id' in b && !(await canSeeClient(req.user, b.client_id || null))) fail(400, 'That client no longer exists');
  if ('project_id' in b && !(await canSeeProject(req.user, b.project_id || null))) fail(400, 'That project no longer exists');
  return changes(b, FIELDS);
};
const published = async (r, title, message) => {
  const c = await pool.query('SELECT c.user_id FROM clients c LEFT JOIN projects p ON p.id=$2 WHERE c.id=$1 AND COALESCE(p.is_hidden,false)=false', [r.client_id, r.project_id]);
  await notify(c.rows[0]?.user_id, title, message, 'report', 'reports');
};

router.use(auth);
router.get('/', route(async (req, res) => res.json(await fetch(req.user, `${current(req.user, 'c')} AND (p.id IS NULL OR ${current(req.user, 'p')})`))));
router.get('/:id', route(async (req, res) => res.json(await one(req.user, req.params.id))));
router.use(staff);
router.post('/', route(async (req, res) => {
  if (blank(req.body.title) || blank(req.body.client_id)) fail(400, 'Title and client required');
  const { sets, values } = await body({ ...req, body: { type: 'monthly', ...req.body }, user: req.user }), cols = [...sets.map(s => s.split('=')[0]), 'created_by']; values.push(req.user.id);
  const id = (await pool.query(`INSERT INTO reports (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  const r = await one(req.user, id);
  if (r.status === 'published') await published(r, 'New report available', `${r.title} is ready for you.`);
  await log(req.user, 'create_report', 'report', id, { title: r.title }, !!r.is_private);
  res.status(201).json(r);
}));
router.put('/:id', route(async (req, res) => {
  const old = await one(req.user, req.params.id);
  const { sets, values } = await body(req);
  if (sets.length) await pool.query(`UPDATE reports SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, old.id]);
  const r = await one(req.user, old.id);
  if (r.status === 'published') await published(r, old.status === 'published' ? 'Report updated' : 'New report available', old.status === 'published' ? `${r.title} has been updated.` : `${r.title} is ready for you.`);
  res.json(r);
}));
router.delete('/:id', requireRole('admin'), route(async (req, res) => {
  const r = await one(req.user, req.params.id);
  await pool.query('DELETE FROM reports WHERE id=$1', [r.id]);
  await log(req.user, 'delete_report', 'report', r.id, { title: r.title }, !!r.is_private);
  res.json({ message: 'Report deleted' });
}));
module.exports = router;
