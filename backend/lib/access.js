// Who may see what. Every list and every single item goes through here, so a private
// client, project or deal is missing for everyone but the super admin, even by direct link.
const { pool } = require('../db/schema');

// SQL that is true when the joined rows are visible to this person
const visible = (user, ...aliases) => user.sees_private || !aliases.length ? 'TRUE'
  : aliases.map(a => `COALESCE(${a}.is_hidden,false)=false`).join(' AND ');

// Extra columns only the super admin ever receives
const privateFlag = (user, ...aliases) => user.sees_private ? `, (${aliases.map(a => `COALESCE(${a}.is_hidden,false)`).join(' OR ')}) AS is_private` : '';

// A hidden person is missing from every list of people, and where their work is shared (a task, a comment)
// others read "Private" instead of the name. They always see themselves as normal.
const person = (user, a = 'u') => user.sees_private ? 'TRUE' : `(COALESCE(${a}.is_hidden,false)=false OR ${a}.id='${user.id}')`;
const masked = (user, a, col, instead) => user.sees_private ? `${a}.${col}` : `CASE WHEN ${a}.is_hidden AND ${a}.id<>'${user.id}' THEN '${instead}' ELSE ${a}.${col} END`;
const named = (user, a = 'u') => masked(user, a, 'name', 'Private');
const initialled = (user, a = 'u') => masked(user, a, 'avatar_initials', '·');
const hiddenNames = async (user) => user.sees_private ? new Set() : new Set((await pool.query('SELECT name FROM users WHERE is_hidden AND id<>$1', [user.id])).rows.map(r => r.name));

// A team member only reaches the businesses that are theirs right now: ones an admin added them to,
// ones where they have an open task or are on an open card, and ones whose running project they belong to. Everyone else is unaffected.
const mine = (user, client) => user.role !== 'professional' ? 'TRUE' : `${client} IN (SELECT cp.client_id FROM client_people cp WHERE cp.user_id='${user.id}'
  UNION SELECT mp.client_id FROM tasks mt JOIN projects mp ON mp.id=mt.project_id WHERE mt.assigned_to='${user.id}' AND mt.status<>'done' AND mp.client_id IS NOT NULL
  UNION SELECT mq.client_id FROM project_members mm JOIN projects mq ON mq.id=mm.project_id WHERE mm.user_id='${user.id}' AND mq.status='active' AND mq.archived_at IS NULL AND mq.client_id IS NOT NULL
  UNION SELECT kb.client_id FROM cards k JOIN brands kb ON kb.id=k.brand_id WHERE '${user.id}'=ANY(k.people) AND k.archived_at IS NULL AND k.stage<>'done' AND kb.client_id IS NOT NULL)`;

const canSeeClient = async (user, id) => {
  if (!id) return true;
  const own = user.role === 'client';
  const r = await pool.query(`SELECT 1 FROM clients c WHERE c.id=$1 AND ${own ? 'c.user_id=$2' : `${visible(user, 'c')} AND ${mine(user, 'c.id')}`}`, own ? [id, user.id] : [id]);
  return r.rowCount > 0;
};
const canSeeProject = async (user, id) => {
  if (!id) return true;
  const r = await pool.query(`SELECT 1 FROM projects p LEFT JOIN clients c ON c.id=p.client_id WHERE p.id=$1 AND ${visible(user, 'p', 'c')} AND (p.client_id IS NULL OR ${mine(user, 'p.client_id')})`, [id]);
  return r.rowCount > 0;
};

const log = (user, action, type, id, details, hidden = false) =>
  pool.query(`INSERT INTO activity_log (user_id,action,entity_type,entity_id,details,visibility) VALUES ($1,$2,$3,$4,$5,$6)`,
    [user.id, action, type, id || null, details ? JSON.stringify(details) : null, hidden ? 'hidden' : 'all'])
    .catch(err => console.error('Activity log:', err.message));

const notify = async (userId, title, message, type, page) => { // in the bell, and on their phone
  if (!userId) return;
  const r = await pool.query('SELECT role FROM users WHERE id=$1 AND is_active=true', [userId]);
  if (!r.rowCount) return;
  await pool.query(`INSERT INTO notifications (user_id,title,message,type,link) VALUES ($1,$2,$3,$4,$5)`, [userId, title, message, type, `/${r.rows[0].role}/${page}`]);
  require('./push').push(userId, { title, body: message, url: `/${r.rows[0].role}/${page}`, tag: type === 'message' ? 'message' : undefined });
};

// For everyday lists: leaves out what has been archived. A client's own portal, money and pay never use this.
const current = (user, ...aliases) => user.role === 'client' ? 'TRUE' : aliases.map(a => `${a}.archived_at IS NULL`).join(' AND ');

module.exports = { mine, person, named, initialled, hiddenNames, current, visible, privateFlag, canSeeClient, canSeeProject, log, notify };
