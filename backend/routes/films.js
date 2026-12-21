const router = require('express').Router();
const express = require('express');
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');
const { log } = require('../lib/access');
const { getSetting, setSetting } = require('../lib/settings');

// The opening film each kind of person sees. Two come with Filmelo; an admin can upload others.
const ROLES = ['admin', 'professional', 'client'], BUILT = ['team', 'clients'], START = { admin: 'team', professional: 'team', client: 'clients' };
const EACH = 45 * 1024 * 1024, uuid = /^[0-9a-f-]{36}$/i;
const isVideo = (b) => b.subarray(4, 8).toString('latin1') === 'ftyp' ? 'video/mp4' : b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3])) ? 'video/webm' : null;
const choice = async () => ({ ...START, ...((await getSetting('film_for')) || {}) });
const list = async () => (await pool.query('SELECT id,title,size::float8 AS size,created_at FROM films ORDER BY created_at')).rows;

router.get('/:id/file', route(async (req, res) => {
  if (!uuid.test(req.params.id)) fail(404, 'Not found');
  const t = (await pool.query('SELECT type,size::int AS size FROM films WHERE id=$1', [req.params.id])).rows[0] || fail(404, 'Not found');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let from = 0, to = t.size - 1;
  if (m && (m[1] || m[2])) { if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, t.size - Number(m[2])); if (from > to) { res.set('Content-Range', `bytes */${t.size}`); return res.status(416).end(); } }
  else to = Math.min(to, 4 * 1024 * 1024 - 1); // big films go out in parts, so they start at once
  const part = (await pool.query('SELECT substring(data FROM $2::int FOR $3::int) AS d FROM films WHERE id=$1', [req.params.id, from + 1, to - from + 1])).rows[0].d;
  res.status(206).set({ 'Content-Type': t.type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${from}-${to}/${t.size}`, 'Content-Length': String(part.length), 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' }).end(part);
}));

router.use(auth);
// What this person should see: a film made for Filmelo, one an admin uploaded, or none
router.get('/mine', route(async (req, res) => { const c = (await choice())[req.user.role] || 'none'; res.json({ film: BUILT.includes(c) ? { built: c } : uuid.test(c) && (await pool.query('SELECT 1 FROM films WHERE id=$1', [c])).rowCount ? { id: c } : null }); }));

router.use(requireRole('admin'));
router.get('/', route(async (req, res) => res.json({ films: await list(), for: await choice() })));
router.put('/for', route(async (req, res) => {
  const { role, film } = req.body; if (!ROLES.includes(role)) fail(400, 'Choose who it is for');
  if (!(film === 'none' || BUILT.includes(film) || (uuid.test(film || '') && (await pool.query('SELECT 1 FROM films WHERE id=$1', [film])).rowCount))) fail(400, 'Choose a film');
  await setSetting('film_for', { ...(await choice()), [role]: film }); await log(req.user, 'choose_film', 'film', null, { role, film });
  res.json({ films: await list(), for: await choice() });
}));
router.post('/', express.raw({ type: () => true, limit: EACH }), route(async (req, res) => {
  const b = req.body, type = Buffer.isBuffer(b) && b.length > 1000 ? isVideo(b) : null; if (!type) fail(400, 'That isn’t a video Filmelo can play. Use an MP4.');
  if ((await pool.query('SELECT COUNT(*)::int AS n FROM films')).rows[0].n >= 6) fail(400, 'There are 6 films already. Remove one first.');
  const title = blank(req.query.title) ? 'Opening film' : String(req.query.title).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);
  await pool.query('INSERT INTO films (title,type,size,data,created_by) VALUES ($1,$2,$3,$4,$5)', [title, type, b.length, b, req.user.id]);
  await log(req.user, 'add_film', 'film', null, { title }); res.status(201).json({ films: await list(), for: await choice() });
}));
router.delete('/:id', route(async (req, res) => {
  if (!uuid.test(req.params.id)) fail(404, 'Not found'); await pool.query('DELETE FROM films WHERE id=$1', [req.params.id]);
  const c = await choice(); for (const r of ROLES) if (c[r] === req.params.id) c[r] = START[r]; await setSetting('film_for', c);
  res.json({ films: await list(), for: c });
}));
// Next time they open Filmelo: play the film again, start the tutorial again. For everyone with a role at once.
router.put('/next', route(async (req, res) => {
  const { role, film, tour } = req.body, sets = [];
  if (!ROLES.includes(role)) fail(400, 'Choose who it is for'); if (typeof film === 'boolean') sets.push(`film_next=${film}`); if (typeof tour === 'boolean') sets.push(`tour_next=${tour}`); if (!sets.length) fail(400, 'Nothing to change');
  const vis = req.user.sees_private ? 'TRUE' : `COALESCE(u.is_hidden,false)=false AND NOT EXISTS (SELECT 1 FROM clients hc WHERE hc.user_id=u.id AND hc.is_hidden)`;
  const r = await pool.query(`UPDATE users u SET ${sets} WHERE u.role=$1 AND u.is_active AND u.id<>$2 AND ${vis}`, [role, req.user.id]);
  res.json({ changed: r.rowCount });
}));
module.exports = router;
