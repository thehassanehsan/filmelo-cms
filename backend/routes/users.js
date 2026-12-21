const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank, clean } = require('../lib/http');
const { log, visible, person } = require('../lib/access');
const { SUPER_EMAIL } = require('../lib/super');
const { initials, mail, strong } = require('./auth').helpers;

const COLS = 'u.id,u.name,u.email,u.role,u.backup_email,u.avatar_initials,u.is_active,u.pending,u.flat_rate,u.created_at';
const ROLES = ['admin', 'professional', 'client'];
// The portal login of a private client is private too
const shown = (user) => `NOT EXISTS (SELECT 1 FROM clients c WHERE c.user_id=u.id AND NOT (${visible(user, 'c')})) AND ${person(user)}`;
const cols = (user) => user.sees_private ? `${COLS},u.is_hidden` : COLS;

router.use(auth);

router.get('/', route(async (req, res) => {
  const r = req.user.role === 'admin'
    ? await pool.query(`SELECT ${cols(req.user)} FROM users u WHERE ${shown(req.user)} ORDER BY u.pending DESC, u.created_at DESC`)
    : await pool.query(`SELECT u.id,u.name,u.role,u.avatar_initials FROM users u WHERE u.role IN ('admin','professional') AND u.is_active=true AND ${person(req.user)} ORDER BY u.name`);
  res.json(r.rows);
}));

// Everyone's character, for the small faces across the app
router.get('/faces', route(async (req, res) => {
  const r = await pool.query(`SELECT u.id,u.avatar_initials AS initials,u.avatar FROM users u WHERE u.is_active AND (u.id=$1 OR (${req.user.role === 'admin' ? shown(req.user) : `u.role<>'client' AND ${person(req.user)}`}))`, [req.user.id]);
  res.json(r.rows);
}));

router.use(requireRole('admin'));

router.post('/', route(async (req, res) => {
  const { name, password, role } = req.body, email = mail(req.body.email);
  if (blank(name) || !/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Please enter a name and a valid email');
  if (!ROLES.includes(role)) fail(400, 'Please choose a role');
  strong(password);
  if (email === SUPER_EMAIL || (await pool.query('SELECT 1 FROM users WHERE lower(email)=$1', [email])).rowCount) fail(409, 'That email is already registered');
  const r = await pool.query(`INSERT INTO users AS u (name,email,password_hash,role,backup_email,avatar_initials) VALUES ($1,$2,$3,$4,$5,$6) RETURNING ${cols(req.user)}`,
    [name.trim(), email, await bcrypt.hash(password, 12), role, clean(req.body.backup_email), initials(name)]);
  await log(req.user, 'create_user', 'user', r.rows[0].id, { name: name.trim(), role });
  res.status(201).json(r.rows[0]);
}));

const target = async (req) => {
  const r = await pool.query(`SELECT u.* FROM users u WHERE u.id=$1 AND ${shown(req.user)}`, [req.params.id]);
  const u = r.rows[0] || fail(404, 'User not found');
  if (u.is_super && !req.user.is_super) fail(403, 'Only the owner of this account can change it');
  return u;
};

// Next time this person opens Filmelo: the opening film, the tutorial
router.put('/:id/next', route(async (req, res) => {
  const sets = []; if (typeof req.body.film === 'boolean') sets.push(`film_next=${req.body.film}`); if (typeof req.body.tour === 'boolean') sets.push(`tour_next=${req.body.tour}`);
  if (!sets.length || !/^[0-9a-f-]{36}$/i.test(req.params.id)) fail(400, 'Nothing to change');
  const r = await pool.query(`UPDATE users u SET ${sets} WHERE u.id=$1 AND ${shown(req.user)} RETURNING film_next,tour_next`, [req.params.id]); if (!r.rowCount) fail(404, 'Not found');
  res.json(r.rows[0]);
}));
router.put('/:id', route(async (req, res) => {
  const old = await target(req), b = req.body, self = old.id === req.user.id;
  if ('name' in b && blank(b.name)) fail(400, 'Name can\'t be empty');
  if ('role' in b && !ROLES.includes(b.role)) fail(400, 'Please choose a role');
  const email = 'email' in b ? mail(b.email) : old.email, role = b.role || old.role, active = 'is_active' in b ? !!b.is_active : old.is_active;
  if (!/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Please enter a valid email');
  if (self && (!active || role !== old.role)) fail(400, 'You can\'t switch off or change the role of your own account');
  if (old.is_super && (!active || role !== 'admin')) fail(400, 'The super admin stays an active admin');
  if (email !== old.email.toLowerCase() && ((email === SUPER_EMAIL && !old.is_super) || (await pool.query('SELECT 1 FROM users WHERE lower(email)=$1 AND id<>$2', [email, old.id])).rowCount)) fail(409, 'That email is already registered');
  if (b.new_password) {
    if (old.role === 'admin' && !self && !req.user.is_super) fail(403, 'Admins change their own password in Settings');
    strong(b.new_password);
    await pool.query('UPDATE users SET password_hash=$1, password_changed_at=NOW() WHERE id=$2', [await bcrypt.hash(b.new_password, 12), old.id]);
    await pool.query('DELETE FROM push_subs WHERE user_id=$1', [old.id]);
  }
  const name = b.name?.trim() || old.name;
  const r = await pool.query(`UPDATE users AS u SET name=$1,email=$2,role=$3,backup_email=$4,is_active=$5,pending=CASE WHEN $5 THEN false ELSE pending END,avatar_initials=$6,updated_at=NOW() WHERE id=$7 RETURNING ${cols(req.user)}`,
    [name, email, role, 'backup_email' in b ? clean(b.backup_email) : old.backup_email, active, initials(name), old.id]);
  await log(req.user, old.pending && active ? 'approve_user' : 'update_user', 'user', old.id, { name }, old.is_hidden);
  res.json(r.rows[0]);
}));

// What this person usually gets for a task. Empty turns it off; pay already set on tasks is never touched.
router.put('/:id/rate', route(async (req, res) => {
  const u = await target(req), v = blank(req.body.rate) ? null : Number(req.body.rate);
  if (u.role === 'client') fail(400, 'Clients have no pay');
  if (v !== null && !(Number.isFinite(v) && v >= 0 && v < 1e9)) fail(400, 'That amount is not valid');
  await pool.query('UPDATE users SET flat_rate=$1 WHERE id=$2', [v || null, u.id]);
  const filled = v && req.body.fill === true ? (await pool.query(`UPDATE tasks t SET monetary_value=$1,updated_at=NOW() WHERE t.assigned_to=$2 AND t.status<>'done' AND COALESCE(t.monetary_value,0)=0
    AND NOT EXISTS (SELECT 1 FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE p.id=t.project_id AND NOT (${visible(req.user, 'p', 'c')}))`, [v, u.id])).rowCount : 0;
  res.json({ flat_rate: v || null, filled });
}));

router.delete('/:id', route(async (req, res) => {
  const u = await target(req);
  if (u.id === req.user.id || u.is_super) fail(400, 'This account can\'t be switched off');
  await pool.query('UPDATE users SET is_active=false, pending=false WHERE id=$1', [u.id]);
  await log(req.user, 'deactivate_user', 'user', u.id, { name: u.name }, u.is_hidden);
  res.json({ message: 'Deactivated' });
}));

module.exports = router;
