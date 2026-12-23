// What each person is owed: approved work, less what they were already handed. This only keeps the record; no money moves here.
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { person, log } = require('../lib/access');
const { EARNED } = require('./tasks');

router.use(auth, requireRole('admin'));
const list = async (user, where = 'TRUE', params = []) => (await pool.query(`SELECT u.id,u.name,u.avatar_initials,u.flat_rate::float AS rate,w.done,w.unpriced,w.earned::float AS earned,w.coming::float AS coming,w.open,COALESCE(x.paid,0)::float AS paid,x.last
  FROM users u JOIN LATERAL (SELECT COUNT(*) FILTER (WHERE t.status='done')::int AS done,COUNT(*) FILTER (WHERE t.status='done' AND COALESCE(t.monetary_value,0)=0)::int AS unpriced,COUNT(*) FILTER (WHERE t.status<>'done')::int AS open,
      COALESCE(SUM(${EARNED}),0) AS earned,COALESCE(SUM(t.monetary_value) FILTER (WHERE t.status<>'done'),0) AS coming FROM tasks t WHERE t.assigned_to=u.id) w ON true
  LEFT JOIN LATERAL (SELECT SUM(amount) AS paid,MAX(paid_at) AS last FROM payouts o WHERE o.user_id=u.id) x ON true
  WHERE u.role='professional' AND u.is_active IS NOT false AND ${person(user)} AND ${where} ORDER BY u.name`, params)).rows.map(r => ({ ...r, owed: Math.max(0, Math.round((r.earned - r.paid) * 100) / 100) }));

router.get('/', route(async (req, res) => res.json(await list(req.user))));
router.post('/:user', route(async (req, res) => {
  const [p] = await list(req.user, 'u.id=$1', [req.params.user]); if (!p) fail(404, 'Not found');
  const amount = Math.round(Number(req.body.amount) * 100) / 100;
  if (!(amount > 0)) fail(400, 'Write how much was paid');
  if (amount > p.owed) fail(400, 'That is more than they are owed');
  const id = (await pool.query('INSERT INTO payouts (user_id,amount,paid_by) VALUES ($1,$2,$3) RETURNING id', [p.id, amount, req.user.id])).rows[0].id;
  await log(req.user, 'paid', 'user', p.id, { title: p.name });
  res.status(201).json({ id, person: (await list(req.user, 'u.id=$1', [p.id]))[0] });
}));
// Undo, for a tap that was a mistake
router.delete('/:id', route(async (req, res) => {
  const r = await pool.query(`DELETE FROM payouts o USING users u WHERE o.id=$1 AND u.id=o.user_id AND o.paid_by=$2 AND o.paid_at>NOW()-INTERVAL '1 hour' AND ${person(req.user)}`, [req.params.id, req.user.id]);
  if (!r.rowCount) fail(404, 'Not found'); res.json({ ok: true });
}));
module.exports = router;
