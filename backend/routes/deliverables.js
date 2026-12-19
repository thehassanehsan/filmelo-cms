const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { current, visible, mine, privateFlag, named, initialled, canSeeClient, canSeeProject, log, notify } = require('../lib/access');

const FIELDS = { title: { required: true, label: 'Title' }, client_id: { required: true, label: 'Client' }, project_id: {}, video_link: { link: true }, status: { empty: 'draft' }, revision_number: { empty: 1 }, description: {} };
const fetch = async (user, where = 'TRUE', params = []) => {
  const scope = user.role === 'client' ? `c.user_id='${user.id}' AND ${visible(user, 'p')}` : `${visible(user, 'p', 'c')} AND (${mine(user, 'd.client_id')} OR d.created_by='${user.id}')`;
  return (await pool.query(`SELECT d.*, c.company_name AS client_name, p.title AS project_title, ${named(user)} AS created_by_name, ${initialled(user)} AS created_by_initials${privateFlag(user, 'p', 'c')}
    FROM deliverables d LEFT JOIN clients c ON c.id=d.client_id LEFT JOIN projects p ON p.id=d.project_id LEFT JOIN users u ON u.id=d.created_by WHERE ${scope} AND ${where} ORDER BY d.created_at DESC`, params)).rows;
};
const one = async (user, id) => (await fetch(user, 'd.id=$1', [id]))[0] || fail(404, 'Deliverable not found');
const check = async (req) => {
  if ('client_id' in req.body && !(await canSeeClient(req.user, req.body.client_id || null))) fail(400, 'That client no longer exists');
  if ('project_id' in req.body && !(await canSeeProject(req.user, req.body.project_id || null))) fail(400, 'That project no longer exists');
};
const clientUser = async (d) => d.is_private ? null : (await pool.query('SELECT c.user_id FROM clients c LEFT JOIN projects p ON p.id=$2 WHERE c.id=$1 AND COALESCE(p.is_hidden,false)=false', [d.client_id, d.project_id])).rows[0]?.user_id;

router.use(auth);
router.get('/', route(async (req, res) => res.json(await fetch(req.user, `${current(req.user, 'c')} AND (p.id IS NULL OR ${current(req.user, 'p')})`))));
router.get('/:id', route(async (req, res) => {
  const d = await one(req.user, req.params.id);
  const r = await pool.query(`SELECT r.*, COALESCE(${named(req.user)},'Former member') AS user_name, ${initialled(req.user)} AS avatar_initials, u.role AS user_role FROM deliverable_remarks r LEFT JOIN users u ON u.id=r.user_id WHERE r.deliverable_id=$1 ORDER BY r.created_at`, [d.id]);
  res.json({ ...d, remarks: r.rows });
}));
router.post('/:id/remarks', route(async (req, res) => {
  if (blank(req.body.content)) fail(400, 'Write something first');
  const d = await one(req.user, req.params.id);
  const r = await pool.query(`WITH n AS (INSERT INTO deliverable_remarks (deliverable_id,user_id,content) VALUES ($1,$2,$3) RETURNING *) SELECT n.*, u.name AS user_name, u.avatar_initials, u.role AS user_role FROM n JOIN users u ON u.id=n.user_id`, [d.id, req.user.id, req.body.content.trim()]);
  // The maker hears from the client, and the client hears from the team
  const to = req.user.role === 'client' ? d.created_by : await clientUser(d);
  if (to && to !== req.user.id) await notify(to, 'New remark', `${req.user.is_hidden ? 'Someone' : req.user.name} left a remark on "${d.title}"`, 'remark', 'deliverables');
  res.status(201).json(r.rows[0]);
}));
router.post('/', staff, route(async (req, res) => {
  if (blank(req.body.title) || blank(req.body.client_id)) fail(400, 'Title and client required');
  await check(req);
  const { sets, values } = changes(req.body, FIELDS), cols = [...sets.map(s => s.split('=')[0]), 'created_by']; values.push(req.user.id);
  const id = (await pool.query(`INSERT INTO deliverables (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  const d = await one(req.user, id);
  await notify(await clientUser(d), 'New deliverable ready', `"${d.title}" is ready for your review.`, 'deliverable', 'deliverables');
  await log(req.user, 'create_deliverable', 'deliverable', id, { title: d.title }, !!d.is_private);
  res.status(201).json(d);
}));
router.put('/:id', staff, route(async (req, res) => {
  await one(req.user, req.params.id); await check(req);
  const { sets, values } = changes(req.body, FIELDS);
  if (sets.length) await pool.query(`UPDATE deliverables SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, req.params.id]);
  res.json(await one(req.user, req.params.id));
}));
router.delete('/:id', requireRole('admin'), route(async (req, res) => {
  const d = await one(req.user, req.params.id);
  await log(req.user, 'delete_deliverable', 'deliverable', d.id, { title: d.title }, !!d.is_private);
  await pool.query('DELETE FROM deliverables WHERE id=$1', [d.id]);
  res.json({ message: 'Deleted' });
}));
module.exports = router;
