const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, requireSuper } = require('../middleware/auth');
const { fail, route, blank, clean, changes } = require('../lib/http');
const { current, person, visible, privateFlag, canSeeClient, canSeeProject, log } = require('../lib/access');

router.use(auth);
const admin = requireRole('admin');

// ── Invoices ── a pending invoice past its due date counts as overdue
const STATUS = `CASE WHEN i.status='pending' AND i.due_date<CURRENT_DATE THEN 'overdue' ELSE i.status END`;
const invoices = async (user, where = 'TRUE', params = []) => {
  const scope = user.role === 'client' ? `c.user_id='${user.id}' AND ${visible(user, 'p')}` : visible(user, 'p', 'c');
  const r = await pool.query(`SELECT i.*, ${STATUS} AS status, c.company_name AS client_name, p.title AS project_title${privateFlag(user, 'p', 'c')} FROM invoices i LEFT JOIN clients c ON c.id=i.client_id LEFT JOIN projects p ON p.id=i.project_id WHERE ${scope} AND ${where} ORDER BY i.created_at DESC`, params);
  if (user.role === 'client') return r.rows.map(({ id, invoice_number, status, issued_date, due_date, paid_date, project_title }) => ({ id, invoice_number, status, issued_date, due_date, paid_date, project_title }));
  return r.rows;
};
const invoice = async (user, id) => (await invoices(user, 'i.id=$1', [id]))[0] || fail(404, 'Invoice not found');

router.get('/invoices', requireRole('admin', 'client'), route(async (req, res) => res.json(await invoices(req.user))));
router.post('/invoices', admin, route(async (req, res) => {
  const { client_id, project_id, amount, due_date, notes } = req.body;
  if (blank(client_id) || !(Number(amount) > 0)) fail(400, 'Choose a client and an amount above zero');
  if (!(await canSeeClient(req.user, client_id)) || !(await canSeeProject(req.user, clean(project_id)))) fail(400, 'That client or project no longer exists');
  const db = await pool.connect();
  let id;
  try { // one at a time, and always above the highest number used, so deleting one never causes a clash
    await db.query('BEGIN'); await db.query('SELECT pg_advisory_xact_lock(4201)');
    const next = (await db.query(`SELECT COALESCE(MAX(NULLIF(regexp_replace(invoice_number,'\\D','','g'),'')::bigint),0)+1 AS n FROM invoices WHERE invoice_number LIKE 'FM-%'`)).rows[0].n;
    id = (await db.query(`INSERT INTO invoices (invoice_number,client_id,project_id,amount,due_date,notes,created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`, [`FM-${String(next).padStart(4, '0')}`, client_id, clean(project_id), amount, clean(due_date), clean(notes), req.user.id])).rows[0].id;
    await db.query('COMMIT');
  } catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; } finally { db.release(); }
  const i = await invoice(req.user, id);
  await log(req.user, 'create_invoice', 'invoice', id, { title: i.invoice_number }, !!i.is_private);
  res.status(201).json(i);
}));
router.put('/invoices/:id', admin, route(async (req, res) => {
  const old = await invoice(req.user, req.params.id), b = { ...req.body };
  if (b.status === 'overdue') delete b.status; // worked out from the due date
  if (b.status && b.status !== 'paid') b.paid_date = null;
  if ('amount' in b && !(Number(b.amount) > 0)) fail(400, 'The amount must be above zero');
  const { sets, values } = changes(b, { status: { empty: 'pending' }, paid_date: {}, notes: {}, amount: { required: true }, due_date: {} });
  if (sets.length) await pool.query(`UPDATE invoices SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, old.id]);
  const i = await invoice(req.user, old.id);
  if (i.status === 'paid' && old.status !== 'paid') await log(req.user, 'invoice_paid', 'invoice', i.id, { title: i.invoice_number }, !!i.is_private);
  res.json(i);
}));
router.delete('/invoices/:id', admin, route(async (req, res) => {
  const i = await invoice(req.user, req.params.id);
  await log(req.user, 'delete_invoice', 'invoice', i.id, { title: i.invoice_number }, !!i.is_private);
  await pool.query('DELETE FROM invoices WHERE id=$1', [i.id]);
  res.json({ message: 'Invoice deleted' });
}));

// ── Activity ── entries about private items disappear along with them
const activity = async (user, limit, who) => {
  const open = user.sees_private ? 'TRUE' : `a.visibility<>'hidden'
    AND NOT EXISTS (SELECT 1 FROM users h WHERE h.is_hidden AND h.id<>'${user.id}' AND (h.id=a.user_id OR (a.entity_type='user' AND h.id=a.entity_id)))
    AND NOT EXISTS (SELECT 1 FROM clients c WHERE a.entity_type='client' AND c.id=a.entity_id AND c.is_hidden)
    AND NOT EXISTS (SELECT 1 FROM brands b LEFT JOIN clients c ON c.id=b.client_id WHERE a.entity_type='brand' AND b.id=a.entity_id AND (b.is_hidden OR COALESCE(c.is_hidden,false)))
    AND NOT EXISTS (SELECT 1 FROM users cu JOIN clients c ON c.user_id=cu.id WHERE c.is_hidden AND (cu.id=a.user_id OR (a.entity_type='user' AND cu.id=a.entity_id)))
    AND NOT EXISTS (SELECT 1 FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE (p.is_hidden OR COALESCE(c.is_hidden,false)) AND p.id=CASE a.entity_type WHEN 'project' THEN a.entity_id
      WHEN 'task' THEN (SELECT project_id FROM tasks WHERE id=a.entity_id) WHEN 'deliverable' THEN (SELECT project_id FROM deliverables WHERE id=a.entity_id) WHEN 'report' THEN (SELECT project_id FROM reports WHERE id=a.entity_id) WHEN 'invoice' THEN (SELECT project_id FROM invoices WHERE id=a.entity_id) END)
    AND NOT EXISTS (SELECT 1 FROM clients c WHERE c.is_hidden AND c.id=CASE a.entity_type WHEN 'deliverable' THEN (SELECT client_id FROM deliverables WHERE id=a.entity_id) WHEN 'report' THEN (SELECT client_id FROM reports WHERE id=a.entity_id) WHEN 'invoice' THEN (SELECT client_id FROM invoices WHERE id=a.entity_id) END)`;
  const r = await pool.query(`SELECT a.*, u.name AS user_name, u.role AS user_role, u.avatar_initials FROM activity_log a LEFT JOIN users u ON u.id=a.user_id WHERE ${open}${who ? ` AND a.user_id='${who}'` : ''} ORDER BY a.created_at DESC LIMIT ${limit}`);
  return user.sees_private ? r.rows : r.rows.map(({ visibility, ...a }) => visibility === 'nameless' ? { ...a, user_id: null, user_name: 'Someone', avatar_initials: '·', user_role: null, details: null, entity_id: null } : a);
};
router.get('/activity', admin, route(async (req, res) => res.json(await activity(req.user, 200, /^[0-9a-f-]{36}$/i.test(req.query.user || '') ? req.query.user : null))));

// ── Super admin: private items ── nothing is ever erased, only shown to fewer people
const KIND = { client: ['clients', 'company_name'], project: ['projects', 'title'], deal: ['sales_pipeline', 'company_name'], brand: ['brands', 'name'], user: ['users', 'name'] };
router.put('/private/log/:id', requireSuper, route(async (req, res) => {
  if (!['all', 'nameless', 'hidden'].includes(req.body.visibility)) fail(400, 'Choose who can see this');
  const r = await pool.query('UPDATE activity_log SET visibility=$1 WHERE id=$2 RETURNING id,visibility', [req.body.visibility, req.params.id]);
  res.json(r.rows[0] || fail(404, 'Not found'));
}));
router.put('/private/:kind/:id', requireSuper, route(async (req, res) => {
  const [table, name] = Object.hasOwn(KIND, req.params.kind) ? KIND[req.params.kind] : fail(404, 'Not found'), hidden = req.body.hidden === true, id = req.params.id;
  if (table === 'users' && id === req.user.id) fail(400, 'Your own account stays visible, so your team can reach you');
  const r = await pool.query(`UPDATE ${table} SET is_hidden=$1 WHERE id=$2 RETURNING id,${name} AS name,is_hidden`, [hidden, id]);
  if (!r.rowCount) fail(404, 'Not found');
  if (hidden && ['client', 'project'].includes(req.params.kind)) {
    // Clear alerts already sitting in other people's bells that name this work
    const p = req.params.kind === 'project' ? 'p.id=$1' : 'p.client_id=$1', c = req.params.kind === 'client' ? 'OR x.client_id=$1' : '';
    await pool.query(`UPDATE notifications n SET is_cleared=true WHERE n.is_cleared=false AND n.user_id<>$2 AND EXISTS (
      SELECT 1 FROM (SELECT t.title FROM tasks t JOIN projects p ON p.id=t.project_id WHERE ${p}
        UNION SELECT x.title FROM deliverables x LEFT JOIN projects p ON p.id=x.project_id WHERE ${p} ${c}
        UNION SELECT x.title FROM reports x LEFT JOIN projects p ON p.id=x.project_id WHERE ${p} ${c}) w WHERE length(w.title)>2 AND position(w.title in n.message)>0)`, [id, req.user.id]);
  }
  if (hidden && table === 'users') await pool.query(`UPDATE notifications SET is_cleared=true WHERE is_cleared=false AND user_id<>ALL($2::uuid[]) AND length($1)>1 AND position($1 in title||' '||COALESCE(message,''))>0`, [r.rows[0].name, [req.user.id, id]]);
  await log(req.user, hidden ? 'made_private' : 'made_visible', req.params.kind, id, { title: r.rows[0].name }, true);
  res.json(r.rows[0]);
}));
router.get('/private', requireSuper, route(async (req, res) => {
  const [clients, projects, deals, logs, brands, people] = await Promise.all([
    pool.query('SELECT id,company_name AS name,industry AS note FROM clients WHERE is_hidden ORDER BY company_name'),
    pool.query('SELECT p.id,p.title AS name,c.company_name AS note FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE p.is_hidden ORDER BY p.title'),
    pool.query('SELECT id,company_name AS name,stage AS note FROM sales_pipeline WHERE is_hidden ORDER BY company_name'),
    pool.query(`SELECT COUNT(*)::int AS n FROM activity_log WHERE visibility<>'all' AND action NOT IN ('made_private','made_visible')`),
    pool.query('SELECT id,name,NULL AS note FROM brands WHERE is_hidden ORDER BY name'),
    pool.query('SELECT id,name,email AS note FROM users WHERE is_hidden ORDER BY name'),
  ]);
  res.json({ client: clients.rows, project: projects.rows, deal: deals.rows, brand: brands.rows, user: people.rows, logs: logs.rows[0].n });
}));

// ── Notifications ──
router.get('/notifications', route(async (req, res) => res.json((await pool.query('SELECT * FROM notifications WHERE user_id=$1 AND is_cleared=false ORDER BY created_at DESC LIMIT 50', [req.user.id])).rows)));
router.put('/notifications/read-all', route(async (req, res) => { await pool.query('UPDATE notifications SET is_read=true WHERE user_id=$1', [req.user.id]); res.json({ ok: true }); }));
router.put('/notifications/:id/read', route(async (req, res) => { await pool.query('UPDATE notifications SET is_read=true WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]); res.json({ ok: true }); }));
router.delete('/notifications/:id', route(async (req, res) => { await pool.query('UPDATE notifications SET is_cleared=true WHERE id=$1 AND user_id=$2', [req.params.id, req.user.id]); res.json({ ok: true }); }));
router.delete('/notifications', route(async (req, res) => { await pool.query('UPDATE notifications SET is_cleared=true WHERE user_id=$1', [req.user.id]); res.json({ ok: true }); }));

// ── Dashboards ──
router.get('/dashboard/stats', admin, route(async (req, res) => {
  const v = (...a) => visible(req.user, ...a), P = 'LEFT JOIN projects p ON p.id=x.project_id LEFT JOIN clients c ON c.id=p.client_id';
  const [clients, tasks, projects, inv, team, recent] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS n FROM clients c WHERE c.status='active' AND ${v('c')} AND ${current(req.user, 'c')}`),
    pool.query(`SELECT x.status, COUNT(*)::int AS count FROM tasks x ${P} WHERE NOT COALESCE(${require('../lib/months').leftover('x', 'p')},false) AND ${v('p', 'c')} AND ${current(req.user, 'p', 'c')} GROUP BY x.status`),
    pool.query(`SELECT p.status, COUNT(*)::int AS count FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE ${v('p', 'c')} AND ${current(req.user, 'p', 'c')} GROUP BY p.status`),
    pool.query(`SELECT COALESCE(SUM(i.amount) FILTER (WHERE i.status='paid'),0)::float AS revenue, COUNT(*) FILTER (WHERE i.status IN ('pending','overdue'))::int AS pending FROM invoices i LEFT JOIN projects p ON p.id=i.project_id LEFT JOIN clients c ON c.id=i.client_id WHERE ${v('p', 'c')}`),
    pool.query(`SELECT COUNT(*)::int AS n FROM users u WHERE role IN ('admin','professional') AND is_active=true AND ${person(req.user)}`),
    activity(req.user, 10),
  ]);
  res.json({
    active_clients: clients.rows[0].n, active_projects: projects.rows.find(r => r.status === 'active')?.count || 0,
    open_tasks: tasks.rows.filter(r => r.status !== 'done').reduce((s, r) => s + r.count, 0),
    revenue: inv.rows[0].revenue, pending_invoices: inv.rows[0].pending, team_members: team.rows[0].n,
    recent_activity: recent, tasks_by_status: tasks.rows, projects_by_status: projects.rows,
  });
}));
router.get('/dashboard/client', requireRole('client'), route(async (req, res) => {
  const c = (await pool.query('SELECT id,company_name,industry,color,logo_url FROM clients WHERE user_id=$1 ORDER BY created_at LIMIT 1', [req.user.id])).rows[0];
  if (!c) return res.json({ client: null, projects: [], reports: [], invoices: [] });
  const [projects, reports] = await Promise.all([
    pool.query(`SELECT p.id,p.title,p.description,p.status,p.priority,p.start_date,p.due_date,p.created_at FROM projects p WHERE EXISTS (SELECT 1 FROM project_viewers pv WHERE pv.project_id=p.id AND pv.user_id=$1) AND ${visible(req.user, 'p')} ORDER BY p.created_at DESC`, [req.user.id]),
    pool.query(`SELECT r.id,r.title,r.type,r.status,r.created_at FROM reports r LEFT JOIN projects p ON p.id=r.project_id WHERE r.client_id=$1 AND r.status='published' AND ${visible(req.user, 'p')} ORDER BY r.created_at DESC LIMIT 5`, [c.id]),
  ]);
  res.json({ client: c, projects: projects.rows, reports: reports.rows, invoices: await invoices(req.user) });
}));
module.exports = router;
