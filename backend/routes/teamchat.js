const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, staff } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');

const { named, initialled } = require('../lib/access');

const cols = (user) => `t.id,t.sender_id,t.content,t.created_at,cardinality(t.hearts) AS hearts,('${user.id}'=ANY(t.hearts)) AS loved,COALESCE(${named(user)},'Former member') AS sender_name,${initialled(user)} AS sender_initials,u.role AS sender_role`;
router.use(auth, staff);
router.get('/', route(async (req, res) => { // the newest 200, oldest first
  const r = await pool.query(`SELECT * FROM (SELECT ${cols(req.user)} FROM team_chat t LEFT JOIN users u ON u.id=t.sender_id WHERE t.is_deleted=false ORDER BY t.created_at DESC LIMIT 200) m ORDER BY created_at`);
  res.json(r.rows);
}));
router.post('/', route(async (req, res) => {
  if (blank(req.body.content)) fail(400, 'Write something first');
  const r = await pool.query(`WITH t AS (INSERT INTO team_chat (sender_id,content) VALUES ($1,$2) RETURNING *) SELECT ${cols(req.user)} FROM t JOIN users u ON u.id=t.sender_id`, [req.user.id, req.body.content.trim()]);
  res.status(201).json(r.rows[0]);
}));
router.put('/:id/heart', route(async (req, res) => {
  if (!/^[0-9a-f-]{36}$/i.test(req.params.id)) fail(404, 'Message not found');
  const r = await pool.query(`WITH t AS (UPDATE team_chat SET hearts=CASE WHEN $2=ANY(hearts) THEN array_remove(hearts,$2) ELSE array_append(hearts,$2) END WHERE id=$1 AND is_deleted=false RETURNING *) SELECT ${cols(req.user)} FROM t LEFT JOIN users u ON u.id=t.sender_id`, [req.params.id, req.user.id]);
  res.json(r.rows[0] || fail(404, 'Message not found'));
}));
module.exports = router;
