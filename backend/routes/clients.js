const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank, changes } = require('../lib/http');
const { visible, mine, current, named, person, log } = require('../lib/access');

const FIELDS = { company_name: { required: true, label: 'Company name' }, contact_name: {}, email: {}, phone: {}, industry: {}, location: {}, status: { empty: 'active' }, notes: {}, user_id: {}, allowed_message_user_ids: { empty: [] }, color: { empty: '#0D4F55' }, logo_url: { link: true } };
// Team members get what they need to do the work; contact details and notes stay with admins
const view = (user) => user.role === 'admin'
  ? `c.*, CASE WHEN ${person(user)} THEN u.email END AS portal_email, ${named(user)} AS portal_user_name, ARRAY(SELECT cp.user_id FROM client_people cp JOIN users pu ON pu.id=cp.user_id WHERE cp.client_id=c.id AND ${person(user, 'pu')}) AS people`
  : user.role === 'client' ? 'c.id,c.company_name,c.contact_name,c.email,c.phone,c.industry,c.location,c.status,c.color,c.logo_url,c.created_at'
  : 'c.id,c.company_name,c.industry,c.status,c.color,c.logo_url,c.created_at';
const fetch = async (user, where, params) => {
  const r = await pool.query(`SELECT ${view(user)} FROM clients c LEFT JOIN users u ON u.id=c.user_id WHERE ${where} ORDER BY c.created_at DESC`, params);
  if (!user.sees_private) r.rows.forEach(c => delete c.is_hidden);
  return r.rows;
};
const scope = (user, n = 1) => user.role === 'client' ? [`c.user_id=$${n}`, [user.id]] : [`${visible(user, 'c')} AND ${mine(user, 'c.id')}`, []];
const one = async (user, id) => { const [w, p] = scope(user, 2); return (await fetch(user, `c.id=$1 AND ${w}`, [id, ...p]))[0] || fail(404, 'Client not found'); };

router.use(auth);
router.get('/', route(async (req, res) => { const [w, p] = scope(req.user); res.json(await fetch(req.user, `${w} AND ${current(req.user, 'c')}`, p)); }));
router.get('/:id', route(async (req, res) => res.json(await one(req.user, req.params.id))));

router.use(requireRole('admin'));
router.post('/', route(async (req, res) => {
  if (blank(req.body.company_name)) fail(400, 'Company name required');
  const { sets, values } = changes(req.body, FIELDS), cols = sets.map(s => s.split('=')[0]);
  const hidden = req.user.sees_private && req.body.is_hidden === true;
  cols.push('created_by', 'is_hidden'); values.push(req.user.id, hidden);
  const r = await pool.query(`INSERT INTO clients (${cols}) VALUES (${values.map((_, i) => `$${i + 1}`)}) RETURNING id,company_name`, values);
  await pool.query(require('../lib/brandsql'));
  await log(req.user, 'create_client', 'client', r.rows[0].id, { company_name: r.rows[0].company_name }, hidden);
  res.status(201).json(await one(req.user, r.rows[0].id));
}));
router.put('/:id', route(async (req, res) => {
  await one(req.user, req.params.id);
  const { sets, values } = changes(req.body, FIELDS);
  if (sets.length) await pool.query(`UPDATE clients SET ${sets},updated_at=NOW() WHERE id=$${values.length + 1}`, [...values, req.params.id]);
  res.json(await one(req.user, req.params.id));
}));
// Who works on this business. Adding someone lets them see it; taking them off closes it again.
router.put('/:id/people', route(async (req, res) => {
  const c = await one(req.user, req.params.id), who = req.body.user_id;
  const u = (await pool.query(`SELECT u.id FROM users u WHERE u.id=$1 AND u.role<>'client' AND ${person(req.user)}`, [who])).rows[0] || fail(400, 'Choose someone from the team');
  if (req.body.on === true) await pool.query('INSERT INTO client_people (client_id,user_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [c.id, u.id]);
  else await pool.query('DELETE FROM client_people WHERE client_id=$1 AND user_id=$2', [c.id, u.id]);
  res.json(await one(req.user, c.id));
}));
router.delete('/:id', route(async (req, res) => {
  const c = await one(req.user, req.params.id);
  await log(req.user, 'delete_client', 'client', c.id, { company_name: c.company_name }, !!c.is_hidden);
  await pool.query('DELETE FROM clients WHERE id=$1', [c.id]);
  res.json({ message: 'Client deleted' });
}));
module.exports = router;
