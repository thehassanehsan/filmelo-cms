const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { named } = require('../lib/access');
const { fail, route, blank, changes } = require('../lib/http');

const FIELDS = { type: { required: true }, category: {}, amount: { required: true, label: 'Amount' }, description: {}, reference: {}, entry_date: { required: true, label: 'Date' } };
const check = (b) => { if ('amount' in b && !(Number(b.amount) > 0)) fail(400, 'Amount must be more than zero'); };

router.use(auth, requireRole('admin'));
router.get('/', route(async (req, res) => {
  const [entries, summary, cats] = await Promise.all([
    pool.query(`SELECT a.*, ${named(req.user)} AS created_by_name FROM accounting a LEFT JOIN users u ON u.id=a.created_by ORDER BY a.entry_date DESC, a.created_at DESC`),
    pool.query(`SELECT COALESCE(SUM(amount) FILTER (WHERE type='income'),0) AS total_income, COALESCE(SUM(amount) FILTER (WHERE type='expense'),0) AS total_expense, COALESCE(SUM(CASE WHEN type='income' THEN amount ELSE -amount END),0) AS balance FROM accounting`),
    pool.query(`SELECT type, category, SUM(amount) AS total FROM accounting GROUP BY type,category ORDER BY type, total DESC`),
  ]);
  res.json({ entries: entries.rows, summary: summary.rows[0], by_category: cats.rows });
}));
router.post('/', route(async (req, res) => {
  if (!['income', 'expense'].includes(req.body.type) || blank(req.body.amount)) fail(400, 'Type and amount required');
  check(req.body);
  const b = { ...req.body }; if (blank(b.entry_date)) delete b.entry_date;
  const { sets, values } = changes(b, FIELDS), cols = [...sets.map(s => s.split('=')[0]), 'created_by']; values.push(req.user.id);
  res.status(201).json((await pool.query(`INSERT INTO accounting (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING *`, values)).rows[0]);
}));
router.put('/:id', route(async (req, res) => {
  check(req.body);
  const { sets, values } = changes(req.body, FIELDS);
  const r = await pool.query(`UPDATE accounting SET ${[...sets, 'updated_at=NOW()']} WHERE id=$${values.length + 1} RETURNING *`, [...values, req.params.id]);
  res.json(r.rows[0] || fail(404, 'Entry not found'));
}));
router.delete('/:id', route(async (req, res) => { await pool.query('DELETE FROM accounting WHERE id=$1', [req.params.id]); res.json({ message: 'Deleted' }); }));
module.exports = router;
