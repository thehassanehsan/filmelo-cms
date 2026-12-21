const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { pool } = require('../db/schema');
const { auth } = require('../middleware/auth');
const { fail, route, blank, clean } = require('../lib/http');
const { log, notify } = require('../lib/access');
const { SUPER_EMAIL, NO_PASSWORD, isSetupToken, retireLeaked, isLeaked, sessionKey, sha } = require('../lib/super');

const sign = (u) => jwt.sign({ id: u.id, v: sessionKey(u) }, process.env.JWT_SECRET, { expiresIn: '7d' });
const initials = (name) => name.trim().split(/\s+/).map(n => n[0]).join('').toUpperCase().slice(0, 2);
const mail = (e) => String(e || '').trim().toLowerCase();
const profile = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, backup_email: u.backup_email, avatar_initials: u.avatar_initials, avatar: u.avatar, film_next: u.film_next, tour_next: u.tour_next, created_at: u.created_at, ...(u.is_super ? { is_super: true } : {}) });
const strong = (p) => { if (typeof p !== 'string' || p.length < 8) fail(400, 'Password must be at least 8 characters'); if (p.length > 72) fail(400, 'Password must be 72 characters or fewer'); if (isLeaked(p)) fail(400, 'That password is publicly known. Please choose another.'); };

// Slow down guessing: 10 wrong tries in 15 minutes
const tries = new Map();
const guard = (key) => { const t = tries.get(key); if (t && t.until > Date.now() && t.n >= 10) fail(429, 'Too many tries. Please wait 15 minutes.'); };
const miss = (key) => { const t = tries.get(key); if (t && t.until > Date.now()) t.n++; else tries.set(key, { n: 1, until: Date.now() + 15 * 60000 }); if (tries.size > 5000) for (const [k, v] of tries) if (v.until < Date.now()) tries.delete(k); };

// Anyone may ask to join; an admin has to approve them first
router.post('/register', route(async (req, res) => {
  const { name, password, backup_email } = req.body, email = mail(req.body.email);
  guard(`r:${req.ip}`); miss(`r:${req.ip}`);
  if (blank(name) || !/^\S+@\S+\.\S+$/.test(email)) fail(400, 'Please enter your name and a valid email');
  strong(password);
  const exists = await pool.query('SELECT 1 FROM users WHERE lower(email)=$1', [email]);
  if (exists.rowCount || email === SUPER_EMAIL) fail(409, 'That email is already registered');
  await pool.query(`INSERT INTO users (name,email,password_hash,role,backup_email,avatar_initials,is_active,pending) VALUES ($1,$2,$3,'professional',$4,$5,false,true)`,
    [name.trim(), email, await bcrypt.hash(password, 12), clean(backup_email), initials(name)]);
  const admins = await pool.query(`SELECT id FROM users WHERE role='admin' AND is_active=true`);
  for (const a of admins.rows) await notify(a.id, 'Someone wants to join', `${name.trim()} is waiting for approval.`, 'info', 'team');
  res.status(201).json({ pending: true });
}));

router.post('/login', route(async (req, res) => {
  const email = mail(req.body.email), password = String(req.body.password || ''), key = `l:${req.ip}:${email}`;
  if (!email || !password) fail(400, 'Email and password required');
  guard(key);
  const r = await pool.query('SELECT * FROM users WHERE lower(email)=$1', [email]), user = r.rows[0];
  const ok = await bcrypt.compare(password, user && user.password_hash !== NO_PASSWORD ? user.password_hash : '$2a$12$C6UzMDM.H6dfI/f/IKcEeO7ZVhMZ6X1aVnF5b7e0z3bZQ0Vt4o7WS');
  if (!user || !ok || user.password_hash === NO_PASSWORD) { miss(key); fail(401, 'That email or password isn\'t right'); }
  if (!user.is_active) fail(403, user.pending ? 'Your account is waiting for an admin to approve it' : 'This account has been switched off');
  tries.delete(key);
  await log(user, 'login', 'user', user.id);
  res.json({ token: sign(user), user: profile(user) });
}));

// First-time setup of the super admin, from the private link
router.post('/setup', route(async (req, res) => {
  guard(`s:${req.ip}`);
  const { token, password } = req.body;
  if (blank(token) || !isSetupToken(token)) { miss(`s:${req.ip}`); fail(400, 'This setup link isn\'t valid'); }
  strong(password);
  const r = await pool.query(`UPDATE users SET password_hash=$1, password_changed_at=NOW(), is_active=true WHERE is_super=true AND password_hash=$2 RETURNING *`, [await bcrypt.hash(password, 12), NO_PASSWORD]);
  if (!r.rowCount) fail(400, 'This setup link has already been used');
  await retireLeaked(pool);
  res.json({ token: sign(r.rows[0]), user: profile(r.rows[0]) });
}));

router.post('/forgot-password', route(async (req, res) => {
  guard(`f:${req.ip}`); miss(`f:${req.ip}`);
  const ready = !!(process.env.SMTP_HOST && process.env.SMTP_USER);
  // Says the same thing whether or not the account exists
  res.json({ email_ready: ready });
  if (!ready) return;
  const r = await pool.query('SELECT * FROM users WHERE lower(email)=$1 AND is_active=true', [mail(req.body.email)]), user = r.rows[0];
  if (!user) return;
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query(`UPDATE users SET reset_token=$1, reset_token_expires=NOW()+INTERVAL '1 hour' WHERE id=$2`, [sha(token), user.id]);
  const url = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
  const post = nodemailer.createTransport({ host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT) || 587, auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });
  for (const to of [...new Set([user.email, user.backup_email].filter(Boolean))]) {
    await post.sendMail({ from: `"Filmelo Media" <${process.env.SMTP_USER}>`, to, subject: 'Reset your Filmelo password', text: `Open this link to choose a new password. It works for 1 hour.\n\n${url}\n\nIf you didn't ask for this, you can ignore it.` })
      .catch(err => console.error('Reset email:', err.message));
  }
}));

router.post('/reset-password', route(async (req, res) => {
  guard(`p:${req.ip}`);
  const { token, password } = req.body;
  if (blank(token)) fail(400, 'This reset link isn\'t valid');
  strong(password);
  const r = await pool.query('UPDATE users SET password_hash=$1, password_changed_at=NOW(), reset_token=NULL, reset_token_expires=NULL WHERE reset_token=$2 AND reset_token_expires>NOW() RETURNING id', [await bcrypt.hash(password, 12), sha(token)]);
  if (!r.rowCount) { miss(`p:${req.ip}`); fail(400, 'This reset link has expired. Please ask for a new one.'); }
  await pool.query('DELETE FROM push_subs WHERE user_id=$1', [r.rows[0].id]);
  res.json({ message: 'Password updated' });
}));

router.get('/me', auth, route(async (req, res) => {
  const r = await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id]);
  res.json(profile(r.rows[0]));
}));

// The opening film or the tutorial has been seen
router.post('/seen', auth, route(async (req, res) => {
  const col = { film: 'film_next', tour: 'tour_next' }[req.body.what] || fail(400, 'Seen what?');
  await pool.query(`UPDATE users SET ${col}=false WHERE id=$1`, [req.user.id]); res.status(204).end();
}));

// Their character: only known parts, so nothing odd can be saved
const LOOK = { skin: 6, hair: 8, hairColor: 8, eyes: 4, outfit: 4, color: 8, extra: 5, weapon: 4 };
router.put('/avatar', auth, route(async (req, res) => {
  const a = {}; for (const [k, n] of Object.entries(LOOK)) { const v = Number(req.body[k]); if (!Number.isInteger(v) || v < 0 || v >= n) fail(400, 'That character isn\'t complete'); a[k] = v; }
  await pool.query('UPDATE users SET avatar=$1,updated_at=NOW() WHERE id=$2', [JSON.stringify(a), req.user.id]);
  res.json(a);
}));

router.put('/profile', auth, route(async (req, res) => {
  const { name, current_password, new_password } = req.body;
  const user = (await pool.query('SELECT * FROM users WHERE id=$1', [req.user.id])).rows[0];
  if ('name' in req.body && blank(name)) fail(400, 'Name can\'t be empty');
  let token;
  if (new_password) {
    if (blank(current_password) || !(await bcrypt.compare(current_password, user.password_hash))) fail(400, 'Your current password isn\'t right');
    strong(new_password);
    const r = await pool.query('UPDATE users SET password_hash=$1, password_changed_at=NOW() WHERE id=$2 RETURNING *', [await bcrypt.hash(new_password, 12), user.id]);
    await pool.query('DELETE FROM push_subs WHERE user_id=$1', [user.id]); // this device turns its alerts back on by itself
    token = sign(r.rows[0]); // keeps this device signed in; every other one is signed out
  }
  const newName = name?.trim() || user.name;
  await pool.query('UPDATE users SET name=$1, backup_email=$2, avatar_initials=$3, updated_at=NOW() WHERE id=$4', [newName, 'backup_email' in req.body ? clean(req.body.backup_email) : user.backup_email, initials(newName), user.id]);
  res.json({ message: 'Saved', token });
}));

module.exports = router;
module.exports.helpers = { initials, mail, strong };
