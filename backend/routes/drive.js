const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, clean, link } = require('../lib/http');

router.use(auth, staff);
router.get('/', route(async (req, res) => {
  const r = await pool.query('SELECT id,folder_link,label,updated_at FROM drive_settings ORDER BY updated_at DESC LIMIT 1');
  res.json(r.rows[0] || null);
}));
router.post('/', requireRole('admin'), route(async (req, res) => {
  const url = link(req.body.folder_link) || fail(400, 'Please paste a Drive link');
  if (!/(^|\.)google\.com$/.test(new URL(url).hostname)) fail(400, 'That isn\'t a Google Drive link');
  const r = await pool.query('INSERT INTO drive_settings (folder_link,label,updated_at) VALUES ($1,$2,NOW()) RETURNING *', [url, clean(req.body.label) || 'Team Drive']);
  await pool.query('DELETE FROM drive_settings WHERE id<>$1', [r.rows[0].id]);
  res.json(r.rows[0]);
}));
module.exports = router;
