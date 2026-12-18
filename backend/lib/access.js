// Who may see what. Every list and every single item goes through here, so a private
// client, project or deal is missing for everyone but the super admin, even by direct link.
const { pool } = require('../db/schema');

// SQL that is true when the joined rows are visible to this person
const visible = (user, ...aliases) => user.sees_private || !aliases.length ? 'TRUE'
  : aliases.map(a => `COALESCE(${a}.is_hidden,false)=false`).join(' AND ');

// Extra columns only the super admin ever receives
const privateFlag = (user, ...aliases) => user.sees_private ? `, (${aliases.map(a => `COALESCE(${a}.is_hidden,false)`).join(' OR ')}) AS is_private` : '';

const canSeeClient = async (user, id) => {
  if (!id) return true;
  const own = user.role === 'client';
  const r = await pool.query(`SELECT 1 FROM clients c WHERE c.id=$1 AND ${own ? 'c.user_id=$2' : visible(user, 'c')}`, own ? [id, user.id] : [id]);
  return r.rowCount > 0;
};
const canSeeProject = async (user, id) => {
  if (!id) return true;
  const r = await pool.query(`SELECT 1 FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE p.id=$1 AND ${visible(user, 'p', 'c')}`, [id]);
  return r.rowCount > 0;
};

const log = (user, action, type, id, details, hidden = false) =>
  pool.query(`INSERT INTO activity_log (user_id,action,entity_type,entity_id,details,visibility) VALUES ($1,$2,$3,$4,$5,$6)`,
    [user.id, action, type, id || null, details ? JSON.stringify(details) : null, hidden ? 'hidden' : 'all'])
    .catch(err => console.error('Activity log:', err.message));

const notify = async (userId, title, message, type, page) => {
  if (!userId) return;
  const r = await pool.query('SELECT role FROM users WHERE id=$1 AND is_active=true', [userId]);
  if (!r.rowCount) return;
  await pool.query(`INSERT INTO notifications (user_id,title,message,type,link) VALUES ($1,$2,$3,$4,$5)`, [userId, title, message, type, `/${r.rows[0].role}/${page}`]);
};

// For everyday lists: leaves out what has been archived. A client's own portal, money and pay never use this.
const current = (user, ...aliases) => user.role === 'client' ? 'TRUE' : aliases.map(a => `${a}.archived_at IS NULL`).join(' AND ');

module.exports = { current, visible, privateFlag, canSeeClient, canSeeProject, log, notify };
