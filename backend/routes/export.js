const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { visible, person, named } = require('../lib/access');
const { EARNED } = require('./tasks');

router.get('/monthly', auth, requireRole('admin'), route(async (req, res) => {
  const y = Number(req.query.year), m = Number(req.query.month);
  if (!Number.isInteger(y) || y < 2000 || y > 2100 || !Number.isInteger(m) || m < 1 || m > 12) fail(400, 'Choose a month and year');
  // The file leaves the app, so private items are only included when the super admin asks
  const viewer = { id: req.user.id, sees_private: req.user.sees_private && req.query.private === '1' }, v = (...a) => visible(viewer, ...a);
  const pad = (n) => String(n).padStart(2, '0'), start = `${y}-${pad(m)}-01`, end = `${y}-${pad(m)}-${pad(new Date(y, m, 0).getDate())}`, span = [start, end];
  const q = (sql, p = []) => pool.query(sql, p).then(r => r.rows);
  const P = (t) => `LEFT JOIN projects p ON p.id=${t}.project_id LEFT JOIN clients c ON c.id=${t}.client_id`;
  const [clients, projects, tasks, deliverables, reports, invoices, dailyReports, sales, accounting, team] = await Promise.all([
    q(`SELECT c.* FROM clients c WHERE ${v('c')} ORDER BY c.company_name`),
    q(`SELECT p.*, c.company_name AS client_name FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE ${v('p', 'c')} ORDER BY p.created_at DESC`),
    q(`SELECT t.*, p.title AS project_title, cl.company_name AS client_name, ${named(viewer)} AS assignee_name, (NOT (${v('p', 'cl')})) AS masked, ${EARNED} AS earned
       FROM tasks t LEFT JOIN projects p ON p.id=t.project_id LEFT JOIN clients cl ON cl.id=p.client_id LEFT JOIN users u ON u.id=t.assigned_to
       WHERE (t.created_at::date BETWEEN $1 AND $2) OR (t.completed_at::date BETWEEN $1 AND $2) OR (t.status<>'done' AND t.created_at::date<=$2::date) ORDER BY assignee_name NULLS LAST, t.created_at`, span),
    q(`SELECT d.*, c.company_name AS client_name FROM deliverables d ${P('d')} WHERE ${v('p', 'c')} AND d.created_at::date BETWEEN $1 AND $2 ORDER BY d.created_at`, span),
    q(`SELECT r.*, c.company_name AS client_name FROM reports r ${P('r')} WHERE ${v('p', 'c')} AND r.created_at::date BETWEEN $1 AND $2 ORDER BY r.created_at`, span),
    q(`SELECT i.*, c.company_name AS client_name FROM invoices i ${P('i')} WHERE ${v('p', 'c')} AND i.issued_date BETWEEN $1 AND $2 ORDER BY i.issued_date`, span),
    q(`SELECT d.*, u.name AS author_name FROM daily_reports d LEFT JOIN users u ON u.id=d.user_id WHERE ${person(viewer)} AND d.report_date BETWEEN $1 AND $2 ORDER BY u.name NULLS LAST, d.report_date DESC`, span),
    q(`SELECT s.*, ${named(viewer)} AS assigned_name FROM sales_pipeline s LEFT JOIN users u ON u.id=s.assigned_to WHERE ${v('s')} ORDER BY s.created_at DESC`),
    q(`SELECT * FROM accounting WHERE entry_date BETWEEN $1 AND $2 ORDER BY entry_date`, span),
    q(`SELECT id,name,email,role,is_active,created_at FROM users u WHERE role<>'client' AND ${person(viewer)} ORDER BY role,name`),
  ]);
  const list = tasks.map(({ masked, ...t }) => masked ? { id: t.id, title: 'Private work', status: t.status, due_date: t.due_date, completed_at: t.completed_at, monetary_value: t.monetary_value, earned: t.earned, assignee_name: t.assignee_name } : t);
  const sum = (type) => accounting.filter(a => a.type === type).reduce((s, a) => s + Number(a.amount), 0), income = sum('income'), expense = sum('expense');
  if (!viewer.sees_private) for (const r of [...clients, ...projects, ...sales]) delete r.is_hidden;
  res.json({ period: { year: y, month: m, start, end }, clients, projects, tasks: list, deliverables, reports, invoices, dailyReports, sales, accounting, team,
    accSummary: { income, expense, balance: income - expense }, taskSummary: { total: list.length, done: list.filter(t => t.status === 'done').length, totalEarned: list.reduce((s, t) => s + Number(t.earned || 0), 0) } });
}));
module.exports = router;
