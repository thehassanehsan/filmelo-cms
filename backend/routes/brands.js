const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { visible, canSeeClient } = require('../lib/access');
const { rows, one, shape } = require('../lib/brands');

router.use(auth, staff);
router.get('/', route(async (req, res) => res.json((await rows(req.user)).map(b => shape(req.user, b)))));
router.get('/:id', route(async (req, res) => {
  const b = await one(req.user, req.params.id), v = visible(req.user, 'p', 'c');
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
  if (req.body.client_id) { // "this is the same brand as…": ORION's copy joins the client
    if (b.client_id || !b.orion_key) fail(400, 'This brand is already joined to a client');
    if (!(await canSeeClient(req.user, req.body.client_id))) fail(400, 'That client no longer exists');
    const db = await pool.connect();
    try {
      await db.query('BEGIN');
      const t = (await db.query('SELECT id,orion_key FROM brands WHERE client_id=$1 FOR UPDATE', [req.body.client_id])).rows[0];
      if (!t || t.orion_key) fail(400, 'That client is already joined to another brand');
      await db.query('UPDATE posting p SET brand_id=$1 WHERE brand_id=$2 AND NOT EXISTS (SELECT 1 FROM posting x WHERE x.brand_id=$1 AND x.post_date=p.post_date)', [t.id, b.id]);
      const gone = (await db.query('DELETE FROM brands WHERE id=$1 RETURNING orion_key,orion,orion_at,posting_days', [b.id])).rows[0];
      await db.query('UPDATE brands SET orion_key=$1,orion=$2,orion_at=$3,posting_days=$4 WHERE id=$5', [gone.orion_key, JSON.stringify(gone.orion), gone.orion_at, gone.posting_days, t.id]);
      await db.query('COMMIT');
      return res.json(shape(req.user, await one(req.user, t.id), true));
    } catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; } finally { db.release(); }
  }
  res.json(shape(req.user, await one(req.user, b.id), true));
}));
module.exports = router;
