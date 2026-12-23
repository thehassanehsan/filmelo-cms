const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, staff } = require('../middleware/auth');
const { person } = require('../lib/access');
const { fail, route, blank, changes } = require('../lib/http');

const FIELDS = { report_date: { required: true, label: 'Date' }, tasks_completed: {}, projects_worked: {}, drive_links: {}, notes: {} };
const fetch = async (user, where = 'TRUE', params = []) => (await pool.query(`SELECT d.*, u.name AS author_name, u.avatar_initials AS author_initials FROM daily_reports d LEFT JOIN users u ON u.id::text=d.user_id::text
  WHERE ${user.role === 'admin' ? person(user) : `d.user_id::text='${user.id}'`} AND ${where} ORDER BY d.report_date DESC, d.created_at DESC`, params)).rows;
const one = async (user, id) => (await fetch(user, 'd.id=$1', [id]))[0] || fail(404, 'Report not found');

router.use(auth, staff);
router.get('/', route(async (req, res) => res.json(await fetch(req.user))));
router.post('/', route(async (req, res) => {
  if (['tasks_completed', 'projects_worked', 'notes', 'drive_links'].every(k => blank(req.body[k]))) fail(400, 'Write at least one thing you worked on');
  const { sets, values } = changes(req.body, FIELDS), cols = [...sets.map(s => s.split('=')[0]), 'user_id']; values.push(req.user.id);
  const id = (await pool.query(`INSERT INTO daily_reports (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id`, values)).rows[0].id;
  res.status(201).json(await one(req.user, id));
}));
router.put('/:id', route(async (req, res) => {
  await one(req.user, req.params.id);
  const { sets, values } = changes(req.body, FIELDS);
  if (sets.length) await pool.query(`UPDATE daily_reports SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, req.params.id]);
  res.json(await one(req.user, req.params.id));
}));
router.delete('/:id', route(async (req, res) => { await one(req.user, req.params.id); await pool.query('DELETE FROM daily_reports WHERE id=$1', [req.params.id]); res.json({ ok: true }); }));
module.exports = router;
