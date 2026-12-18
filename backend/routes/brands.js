const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { current, visible, canSeeClient, canSeeProject } = require('../lib/access');
const { getSetting } = require('../lib/settings');
const { rows, one, shape } = require('../lib/brands');

router.use(auth, staff);
router.get('/', route(async (req, res) => res.json((await rows(req.user)).map(b => shape(req.user, b)))));
// The team's whole Trello board. Lists of private brands are left out; lists that belong to no brand are for admins.
router.get('/trello', route(async (req, res) => {
  const all = (await pool.query('SELECT b.id,b.orion,COALESCE(c.company_name,b.name) AS name,c.industry,c.color FROM brands b LEFT JOIN clients c ON c.id=b.client_id WHERE b.orion_key IS NOT NULL')).rows;
  const seen = new Set((await rows(req.user)).map(b => b.id)), link = await getSetting('orion_link'), same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
  const board = await getSetting('orion_board') || all.filter(b => b.orion?.cards?.length).map(b => ({ name: b.orion.trello || b.name, cards: b.orion.cards }));
  const lists = board.flatMap(l => { const b = all.find(x => x.orion?.trello && same(x.orion.trello, l.name)); if (b ? !seen.has(b.id) : req.user.role !== 'admin') return []; return [{ name: l.name, cards: l.cards, brand: b ? { id: b.id, name: b.name, industry: b.industry, color: b.color, picture: b.orion.picture || null } : null }]; });
  res.json({ lists, read_at: link?.trelloAt || null });
}));
// Every post ORION has seen, newest first
router.get('/videos', route(async (req, res) => res.json((await rows(req.user)).flatMap(b => (b.orion?.posts || []).map(p => ({ ...p, brand_id: b.id, brand: b.name, color: b.color }))).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 300))));
// What ORION's brands replaced. Nothing was deleted, so any of it can come back.
const archive = requireRole('admin');
router.get('/archive', archive, route(async (req, res) => {
  const open = `COUNT(t.id) FILTER (WHERE t.status<>'done' AND t.assigned_to IS NOT NULL)::int AS open_tasks`, v = visible(req.user, 'c');
  const [clients, projects, taken] = await Promise.all([
    pool.query(`SELECT c.id,c.company_name AS name,c.industry AS note,c.archived_at,${open} FROM clients c LEFT JOIN projects p ON p.client_id=c.id LEFT JOIN tasks t ON t.project_id=p.id WHERE c.archived_at IS NOT NULL AND ${v} GROUP BY c.id ORDER BY c.company_name`),
    pool.query(`SELECT p.id,p.title AS name,c.company_name AS note,p.archived_at,${open} FROM projects p LEFT JOIN clients c ON c.id=p.client_id LEFT JOIN tasks t ON t.project_id=p.id WHERE p.archived_at IS NOT NULL AND (c.id IS NULL OR c.archived_at IS NULL) AND ${visible(req.user, 'p', 'c')} GROUP BY p.id,c.company_name ORDER BY p.title`),
    getSetting('orion_replaced')]);
  res.json({ client: clients.rows, project: projects.rows, replaced_at: taken?.at || null });
}));
router.put('/archive/:kind/:id', archive, route(async (req, res) => {
  const { kind, id } = req.params, away = req.body.archived === true;
  if (!(kind === 'client' ? await canSeeClient(req.user, id) : kind === 'project' ? await canSeeProject(req.user, id) : false)) fail(404, 'Not found');
  if (kind === 'client') { // a client comes back with the projects that left with it
    const c = (await pool.query('SELECT archived_at FROM clients WHERE id=$1', [id])).rows[0];
    if (!away && c.archived_at) await pool.query('UPDATE projects SET archived_at=NULL WHERE client_id=$1 AND archived_at=$2', [id, c.archived_at]);
    await pool.query(`UPDATE clients SET archived_at=${away ? 'NOW()' : 'NULL'} WHERE id=$1`, [id]);
  } else await pool.query(`UPDATE projects SET archived_at=${away ? 'NOW()' : 'NULL'} WHERE id=$1`, [id]);
  res.json({ ok: true });
}));

router.get('/:id', route(async (req, res) => {
  const b = await one(req.user, req.params.id), v = `${visible(req.user, 'p', 'c')} AND ${current(req.user, 'p')}`;
  const projects = b.client_id ? (await pool.query(`SELECT p.id,p.title,p.status,p.due_date, COUNT(t.id)::int AS tasks, COUNT(t.id) FILTER (WHERE t.status='done')::int AS done
    FROM projects p JOIN clients c ON c.id=p.client_id LEFT JOIN tasks t ON t.project_id=p.id WHERE p.client_id=$1 AND ${v} ${req.user.role === 'admin' ? '' : 'AND EXISTS (SELECT 1 FROM project_members m WHERE m.project_id=p.id AND m.user_id=$2)'} GROUP BY p.id ORDER BY p.created_at DESC LIMIT 20`, req.user.role === 'admin' ? [b.client_id] : [b.client_id, req.user.id])).rows : [];
  res.json({ ...shape(req.user, b, true), projects });
}));
router.put('/:id', requireRole('admin'), route(async (req, res) => {
  const b = await one(req.user, req.params.id);
  if ('posting_days' in req.body) {
    const d = [...new Set(req.body.posting_days)].map(Number).sort();
    if (d.some(x => !(Number.isInteger(x) && x >= 0 && x <= 6))) fail(400, 'Choose days of the week');
    await pool.query('UPDATE brands SET posting_days=$1 WHERE id=$2', [d, b.id]);
  }
  if ('active' in req.body) await pool.query('UPDATE brands SET is_active=$1 WHERE id=$2', [req.body.active === true, b.id]);
  res.json(shape(req.user, await one(req.user, b.id), true));
}));
module.exports = router;
