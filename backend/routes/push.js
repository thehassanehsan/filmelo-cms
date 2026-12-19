// Turning phone notifications on and off, one device at a time
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { keys, push, okEndpoint } = require('../lib/push');

router.use(auth);
router.get('/key', route(async (req, res) => res.json({ key: (await keys()).publicKey })));
router.post('/', route(async (req, res) => {
  const { endpoint, keys: k } = req.body || {}, b64 = /^[\w-]{10,200}=*$/;
  if (!okEndpoint(endpoint) || !b64.test(k?.p256dh || '') || !b64.test(k?.auth || '')) fail(400, 'This device can\'t receive notifications');
  // A device belongs to whoever is signed in on it now
  await pool.query(`INSERT INTO push_subs (user_id,endpoint,p256dh,auth) VALUES ($1,$2,$3,$4) ON CONFLICT (endpoint) DO UPDATE SET user_id=$1,p256dh=$3,auth=$4,created_at=NOW()`, [req.user.id, endpoint, k.p256dh, k.auth]);
  await pool.query('DELETE FROM push_subs WHERE user_id=$1 AND id NOT IN (SELECT id FROM push_subs WHERE user_id=$1 ORDER BY created_at DESC LIMIT 10)', [req.user.id]);
  if (req.body.hello) await push(req.user.id, { title: 'Notifications are on', body: 'New tasks, messages and deadlines will show up like this.', url: `/${req.user.role}`, tag: 'hello' });
  res.status(201).json({ ok: true });
}));
router.post('/off', route(async (req, res) => { await pool.query('DELETE FROM push_subs WHERE user_id=$1 AND endpoint=$2', [req.user.id, String(req.body?.endpoint || '')]); res.json({ ok: true }); }));
module.exports = router;
