const jwt = require('jsonwebtoken');
const { pool } = require('../db/schema');
const { route } = require('../lib/http');
const { sessionKey } = require('../lib/super');

// The account is read fresh each time, so a role change, a deactivation or a new
// password takes effect straight away instead of when the 7-day token runs out.
const auth = route(async (req, res, next) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return res.status(401).json({ error: 'Please sign in' });
  let token;
  try { token = jwt.verify(header.slice(7), process.env.JWT_SECRET); }
  catch { return res.status(401).json({ error: 'Your session has ended. Please sign in again.' }); }
  const r = await pool.query('SELECT id,name,email,role,is_super,is_hidden,is_active,password_hash FROM users WHERE id=$1', [token.id]);
  const user = r.rows[0];
  const stale = user && token.v !== sessionKey(user); // the password has changed since this session began
  if (!user || !user.is_active || stale) return res.status(401).json({ error: 'Your session has ended. Please sign in again.' });
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role, is_super: user.is_super, is_hidden: user.is_hidden };
  // The super admin can look at the workspace the way everyone else sees it
  req.user.sees_private = user.is_super && req.headers['x-view-as'] !== 'team';
  next();
});

const requireRole = (...roles) => (req, res, next) => roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You don\'t have access to this' });
const requireSuper = (req, res, next) => req.user.is_super ? next() : res.status(404).json({ error: 'Not found' });
const staff = requireRole('admin', 'professional');

module.exports = { auth, requireRole, requireSuper, staff };
