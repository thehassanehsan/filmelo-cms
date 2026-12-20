const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');
const { visible, mine, person, named, initialled, notify } = require('../lib/access');

// Only the two people in a chat read it. Earlier wording of an edited message isn't shown to the other person.
const cols = (user) => `m.id,m.sender_id,m.receiver_id,CASE WHEN m.is_deleted THEN '[Message deleted]' ELSE m.content END AS content,m.is_read,m.is_edited,m.is_deleted,m.created_at,m.updated_at,cardinality(m.hearts) AS hearts,('${user.id}'=ANY(m.hearts)) AS loved,${named(user, 's')} AS sender_name,${initialled(user, 's')} AS sender_initials,CASE WHEN m.forwarded_from IS NOT NULL THEN COALESCE(${named(user, 'fu')},'someone') END AS forwarded_from_name`;
const JOINS = `LEFT JOIN users s ON s.id=m.sender_id LEFT JOIN messages f ON f.id=m.forwarded_from LEFT JOIN users fu ON fu.id=f.sender_id`;
const shown = (user) => `NOT EXISTS (SELECT 1 FROM clients c WHERE c.user_id=u.id AND NOT (${visible(user, 'c')})) AND ${person(user)}${user.role === 'professional' ? ` AND (u.role<>'client' OR EXISTS (SELECT 1 FROM clients c WHERE c.user_id=u.id AND (${mine(user, 'c.id')} OR '${user.id}'=ANY(COALESCE(c.allowed_message_user_ids,'{}')))))` : ''}`;
const contacts = async (user, id) => {
  const base = 'u.id,u.name,u.role,u.avatar_initials', one = `${id ? `AND u.id='${id}'` : ''} AND ${person(user)}${user.is_hidden ? ' AND u.is_super' : ''}`; // a hidden person writes to the super admin only: nobody else could answer
  if (user.role === 'client') return (await pool.query(`SELECT ${base} FROM users u WHERE u.is_active=true ${one} AND u.role<>'client' AND u.id=ANY(SELECT unnest(allowed_message_user_ids) FROM clients WHERE user_id=$1) ORDER BY u.name`, [user.id])).rows;
  return (await pool.query(`SELECT ${base} FROM users u WHERE u.is_active=true ${one} AND u.id<>$1 AND ${shown(user)} ORDER BY u.name`, [user.id])).rows;
};
const uuid = /^[0-9a-f-]{36}$/i;

router.use(auth);
router.get('/allowed-contacts', route(async (req, res) => res.json(await contacts(req.user))));
router.get('/conversations', route(async (req, res) => {
  const r = await pool.query(`WITH last AS (
      SELECT DISTINCT ON (CASE WHEN sender_id=$1 THEN receiver_id ELSE sender_id END) CASE WHEN sender_id=$1 THEN receiver_id ELSE sender_id END AS other_user, CASE WHEN is_deleted THEN '[Message deleted]' ELSE content END AS last_message, created_at AS last_at, sender_id
      FROM messages WHERE sender_id=$1 OR receiver_id=$1 ORDER BY 1, created_at DESC)
    SELECT l.*, u.name AS other_name, u.avatar_initials AS other_initials, u.role AS other_role, (SELECT COUNT(*)::int FROM messages x WHERE x.sender_id=l.other_user AND x.receiver_id=$1 AND x.is_read=false AND x.is_deleted=false) AS unread
    FROM last l JOIN users u ON u.id=l.other_user WHERE ${shown(req.user)} ORDER BY l.last_at DESC`, [req.user.id]);
  res.json(r.rows);
}));
router.get('/unread/count', route(async (req, res) => {
  const r = await pool.query(`SELECT COUNT(*)::int AS count FROM messages m JOIN users u ON u.id=m.sender_id WHERE m.receiver_id=$1 AND m.is_read=false AND m.is_deleted=false AND ${person(req.user)}`, [req.user.id]);
  res.json(r.rows[0]);
}));
router.get('/:userId', route(async (req, res) => {
  if (!uuid.test(req.params.userId) || !(await pool.query(`SELECT 1 FROM users u WHERE u.id=$1 AND ${person(req.user)}`, [req.params.userId])).rowCount) return res.json([]);
  await pool.query('UPDATE messages SET is_read=true WHERE sender_id=$1 AND receiver_id=$2 AND is_read=false', [req.params.userId, req.user.id]);
  const r = await pool.query(`SELECT * FROM (SELECT ${cols(req.user)} FROM messages m ${JOINS} WHERE (m.sender_id=$1 AND m.receiver_id=$2) OR (m.sender_id=$2 AND m.receiver_id=$1) ORDER BY m.created_at DESC LIMIT 500) z ORDER BY created_at`, [req.user.id, req.params.userId]);
  res.json(r.rows);
}));
router.post('/', route(async (req, res) => {
  const { receiver_id, content, forwarded_from } = req.body;
  if (blank(content)) fail(400, 'Write something first');
  if (!uuid.test(receiver_id || '') || !(await contacts(req.user, receiver_id)).length) fail(403, 'You can\'t message this person');
  if (forwarded_from && !(await pool.query('SELECT 1 FROM messages WHERE id=$1 AND is_deleted=false AND (sender_id=$2 OR receiver_id=$2)', [forwarded_from, req.user.id])).rowCount) fail(400, 'That message can\'t be forwarded');
  const r = await pool.query(`WITH m AS (INSERT INTO messages (sender_id,receiver_id,content,forwarded_from) VALUES ($1,$2,$3,$4) RETURNING *) SELECT ${cols(req.user)} FROM m ${JOINS}`, [req.user.id, receiver_id, content.trim(), forwarded_from || null]);
  await notify(receiver_id, 'New message', `Message from ${req.user.name}`, 'message', 'messages');
  res.status(201).json(r.rows[0]);
}));
const own = async (req) => {
  const m = (await pool.query('SELECT * FROM messages WHERE id=$1 AND (sender_id=$2 OR receiver_id=$2)', [req.params.id, req.user.id])).rows[0] || fail(404, 'Message not found');
  if (m.sender_id !== req.user.id) fail(403, 'You can only change your own messages');
  if (m.is_deleted) fail(400, 'This message was deleted');
  return m;
};
router.put('/:id/edit', route(async (req, res) => {
  const m = await own(req);
  if (blank(req.body.content)) fail(400, 'Write something first');
  const r = await pool.query(`WITH m AS (UPDATE messages SET original_content=COALESCE(original_content,content), content=$1, is_edited=true, updated_at=NOW() WHERE id=$2 RETURNING *) SELECT ${cols(req.user)} FROM m ${JOINS}`, [req.body.content.trim(), m.id]);
  res.json(r.rows[0]);
}));
// A heart on a message: from either of the two people in the chat, on and off again
router.put('/:id/heart', route(async (req, res) => {
  if (!uuid.test(req.params.id)) fail(404, 'Message not found');
  const r = await pool.query(`WITH m AS (UPDATE messages SET hearts=CASE WHEN $2=ANY(hearts) THEN array_remove(hearts,$2) ELSE array_append(hearts,$2) END WHERE id=$1 AND is_deleted=false AND (sender_id=$2 OR receiver_id=$2) RETURNING *) SELECT ${cols(req.user)} FROM m ${JOINS}`, [req.params.id, req.user.id]);
  res.json(r.rows[0] || fail(404, 'Message not found'));
}));
router.delete('/:id', route(async (req, res) => {
  const m = await own(req); // the text is kept on the server, hidden from both people
  await pool.query('UPDATE messages SET is_deleted=true, original_content=COALESCE(original_content,content), updated_at=NOW() WHERE id=$1', [m.id]);
  res.json({ message: 'Deleted' });
}));
module.exports = router;
