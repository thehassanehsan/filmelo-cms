const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { visible, named, initialled } = require('../lib/access');

const FIELDS = { company_name: { required: true, label: 'Company name' }, contact_name: {}, contact_email: {}, contact_phone: {}, stage: { empty: 'prospect' }, package: {}, value: {}, assigned_to: {}, deadline: {}, notes: {} };
const fetch = async (user, where = 'TRUE', params = []) => {
  const r = await pool.query(`SELECT s.*, ${named(user)} AS assigned_name, ${initialled(user)} AS avatar_initials FROM sales_pipeline s LEFT JOIN users u ON u.id=s.assigned_to WHERE ${visible(user, 's')} AND ${where} ORDER BY s.created_at DESC`, params);
  if (!user.sees_private) r.rows.forEach(d => delete d.is_hidden);
  return r.rows;
};
const one = async (user, id) => (await fetch(user, 's.id=$1', [id]))[0] || fail(404, 'Deal not found');

router.use(auth, requireRole('admin'));
router.get('/', route(async (req, res) => res.json(await fetch(req.user))));
router.post('/', route(async (req, res) => {
  if (blank(req.body.company_name)) fail(400, 'Company name required');
  const { sets, values } = changes(req.body, FIELDS), cols = [...sets.map(s => s.split('=')[0]), 'created_by', 'is_hidden']; values.push(req.user.id, req.user.sees_private && req.body.is_hidden === true);
  const id = (await pool.query(`INSERT INTO sales_pipeline (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  res.status(201).json(await one(req.user, id));
}));
router.put('/:id', route(async (req, res) => {
  await one(req.user, req.params.id);
  const { sets, values } = changes(req.body, FIELDS);
  if (sets.length) await pool.query(`UPDATE sales_pipeline SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, req.params.id]);
  res.json(await one(req.user, req.params.id));
}));
router.delete('/:id', route(async (req, res) => { await one(req.user, req.params.id); await pool.query('DELETE FROM sales_pipeline WHERE id=$1', [req.params.id]); res.json({ message: 'Deleted' }); }));
module.exports = router;
