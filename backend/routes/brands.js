const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, link } = require('../lib/http');
const { current, visible, canSeeClient, canSeeProject } = require('../lib/access');
const { getSetting } = require('../lib/settings');
const { rows, one, shape } = require('../lib/brands');
const { progress } = require('../lib/progress');

router.use(auth, staff);
router.get('/', route(async (req, res) => res.json((await rows(req.user)).map(b => shape(req.user, b)))));
// How far each brand's month is, for Home and the brand columns
router.get('/progress', route(async (req, res) => res.json(await progress(req.user))));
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
    FROM projects p JOIN clients c ON c.id=p.client_id LEFT JOIN tasks t ON t.project_id=p.id WHERE p.client_id=$1 AND ${v} GROUP BY p.id ORDER BY p.created_at DESC LIMIT 20`, [b.client_id])).rows : [];
  res.json({ ...shape(req.user, b, true), projects });
}));
router.put('/:id', requireRole('admin'), route(async (req, res) => {
  const b = await one(req.user, req.params.id);
  if ('posting_days' in req.body) {
    const d = [...new Set(req.body.posting_days)].map(Number).sort();
    if (d.some(x => !(Number.isInteger(x) && x >= 0 && x <= 6))) fail(400, 'Choose days of the week');
    await pool.query('UPDATE brands SET posting_days=$1 WHERE id=$2', [d, b.id]);
  }
  const x = req.body, txt = (v, n) => blank(v) ? null : String(v).trim().slice(0, n);
  if ('name' in x) { if (blank(x.name)) fail(400, 'The brand needs a name'); await pool.query(b.client_id ? 'UPDATE clients SET company_name=$1,updated_at=NOW() WHERE id=$2' : 'UPDATE brands SET name=$1 WHERE id=$2', [txt(x.name, 200), b.client_id || b.id]); }
  if (b.client_id && 'industry' in x) await pool.query('UPDATE clients SET industry=$1,updated_at=NOW() WHERE id=$2', [txt(x.industry, 100), b.client_id]);
  if (b.client_id && 'color' in x) { if (!/^#[0-9a-f]{6}$/i.test(x.color || '')) fail(400, 'That colour is not valid'); await pool.query('UPDATE clients SET color=$1,updated_at=NOW() WHERE id=$2', [x.color, b.client_id]); }
  const own = {}; // empty goes back to what ORION says
  if ('deliver' in x) own.deliver = txt(x.deliver, 160);
  if ('website' in x) own.website = link(x.website);
  if ('note' in x) own.note = txt(x.note, 2000);
  if ('budget' in x) { own.budget = blank(x.budget) ? null : Number(x.budget); if (own.budget !== null && !(own.budget >= 0 && own.budget < 1e8)) fail(400, 'That amount is not valid'); }
  if (x.flag === null) own.flag_off = b.orion?.flag || null;
  if (Object.keys(own).length) await pool.query('UPDATE brands SET own=jsonb_strip_nulls(own||$1::jsonb) WHERE id=$2', [JSON.stringify(own), b.id]);
  if ('active' in req.body) { // a brand and its client are the same business, so both follow
    const on = req.body.active === true; await pool.query('UPDATE brands SET is_active=$1 WHERE id=$2', [on, b.id]);
    if (b.client_id && (b.client_status === 'inactive') === on) await pool.query('UPDATE clients SET status=$1,updated_at=NOW() WHERE id=$2', [on ? 'active' : 'inactive', b.client_id]);
  }
  res.json(shape(req.user, await one(req.user, b.id), true));
}));
module.exports = router;
