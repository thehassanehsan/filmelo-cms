// The one super admin. The account is created without a password; its owner sets one
// through a private single-use link. Only the link's fingerprint is stored here.
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const SUPER_EMAIL = (process.env.SUPER_ADMIN_EMAIL || 'thehassanehsan@gmail.com').trim().toLowerCase();
const SETUP_HASH = process.env.SUPER_ADMIN_SETUP_HASH || 'ae7384b59d3009f85d734011ff241a24b7de8116578488572436bdd4f1bf18c9';
const SETUP_UNTIL = new Date(process.env.SUPER_ADMIN_SETUP_UNTIL || '2027-01-02T00:00:00Z');
const NO_PASSWORD = '!'; // never matches any password

// Passwords that were once written in the public code
const LEAKED = ['Filmelo@2025', 'Filmelo@Admin2025!'];
const sha = (t) => crypto.createHash('sha256').update(String(t)).digest('hex');
const isSetupToken = (t) => Date.now() < SETUP_UNTIL && crypto.timingSafeEqual(Buffer.from(sha(t)), Buffer.from(SETUP_HASH.padEnd(64).slice(0, 64)));

const ensureSuper = async (pool) => {
  const has = await pool.query('SELECT 1 FROM users WHERE is_super=true');
  if (has.rowCount) return;
  const old = await pool.query('SELECT id FROM users WHERE lower(email)=$1', [SUPER_EMAIL]);
  if (old.rowCount) {
    // Sign-up used to be open, so an existing account is only trusted after the private link is used
    await pool.query(`UPDATE users SET role='admin', is_super=true, is_active=true, password_hash=$2, password_changed_at=NOW(), reset_token=NULL WHERE id=$1`, [old.rows[0].id, NO_PASSWORD]);
  } else {
    await pool.query(`INSERT INTO users (name,email,password_hash,role,avatar_initials,is_super) VALUES ('Hassan Ehsan',$1,$2,'admin','HE',true)`, [SUPER_EMAIL, NO_PASSWORD]);
  }
  console.log('✅ Super admin account is ready to be set up');
};

// Once the super admin is in, the published passwords stop working everywhere
const retireLeaked = async (pool) => {
  const r = await pool.query(`SELECT id, password_hash FROM users WHERE role='admin' AND is_super=false AND password_hash<>$1`, [NO_PASSWORD]);
  for (const u of r.rows) for (const p of LEAKED) if (await bcrypt.compare(p, u.password_hash)) {
    await pool.query('UPDATE users SET password_hash=$2, password_changed_at=NOW() WHERE id=$1', [u.id, NO_PASSWORD]);
  }
};
// Ties a session to the password it was opened with, so changing the password ends it
const sessionKey = (u) => sha(u.password_hash).slice(0, 16);
const isLeaked = (p) => LEAKED.includes(p);

module.exports = { SUPER_EMAIL, NO_PASSWORD, isSetupToken, ensureSuper, retireLeaked, isLeaked, sessionKey, sha };
