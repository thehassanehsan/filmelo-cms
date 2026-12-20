const router = require('express').Router();
const express = require('express');
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');
const { log } = require('../lib/access');
const { getSetting, setSetting } = require('../lib/settings');

// The soundtrack: songs an admin uploads, played for everyone, on the sign-in page too.
const EACH = 15 * 1024 * 1024, ALL = 180 * 1024 * 1024;
const uuid = /^[0-9a-f-]{36}$/i;
const typeOf = (b) => b.subarray(0, 3).toString('latin1') === 'ID3' || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0 && (b[1] & 0x06) !== 0) ? 'audio/mpeg' : b.subarray(4, 8).toString('latin1') === 'ftyp' ? 'audio/mp4' : b.subarray(0, 4).toString('latin1') === 'OggS' ? 'audio/ogg' : b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WAVE' ? 'audio/wav' : null;
const list = async () => (await pool.query('SELECT id,title,size::float8 AS size,is_on FROM tracks ORDER BY pos,created_at')).rows;
const name = (v) => blank(v) ? null : String(v).replace(/[\u0000-\u001f]/g, '').trim().slice(0, 120);

// How loud the soundtrack may ever get, for everyone
const START = .2;
const max = async () => { const v = Number((await getSetting('music_max'))?.level); return v >= 0 && v <= 1 ? v : START; };
router.get('/now', route(async (req, res) => res.json({ max: await max(), tracks: (await list()).filter(x => x.is_on).map(({ id, title }) => ({ id, title })) })));
router.get('/', route(async (req, res) => { const t = (await list()).filter(x => x.is_on).map(({ id, title }) => ({ id, title })); res.set('Cache-Control', 'public, max-age=30'); res.json(t); }));
// Sent in pieces when a browser asks for them, which iPhones always do
router.get('/:id/file', route(async (req, res) => {
  if (!uuid.test(req.params.id)) fail(404, 'Not found');
  const t = (await pool.query('SELECT type,size::int AS size FROM tracks WHERE id=$1', [req.params.id])).rows[0] || fail(404, 'Not found');
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range || ''); let from = 0, to = t.size - 1;
  if (m && (m[1] || m[2])) { if (m[1]) { from = Number(m[1]); if (m[2]) to = Math.min(to, Number(m[2])); } else from = Math.max(0, t.size - Number(m[2])); if (from > to) { res.set('Content-Range', `bytes */${t.size}`); return res.status(416).end(); } }
  const part = (await pool.query('SELECT substring(data FROM $2::int FOR $3::int) AS d FROM tracks WHERE id=$1', [req.params.id, from + 1, to - from + 1])).rows[0].d;
  res.set({ 'Content-Type': t.type, 'Accept-Ranges': 'bytes', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Length': String(part.length) });
  if (m) { res.status(206).set('Content-Range', `bytes ${from}-${to}/${t.size}`); }
  res.end(part);
}));

router.use(auth, requireRole('admin'));
router.get('/all', route(async (req, res) => { const t = await list(); res.json({ max: await max(), tracks: t, used: t.reduce((n, x) => n + x.size, 0), room: ALL, each: EACH }); }));
router.post('/', express.raw({ type: () => true, limit: EACH }), route(async (req, res) => {
  const b = req.body, type = Buffer.isBuffer(b) && b.length > 1000 ? typeOf(b) : null; if (!type) fail(400, 'That isn’t a song file Filmelo can play. Use an MP3.');
  const used = (await pool.query('SELECT COALESCE(SUM(size),0)::float8 AS n,COALESCE(MAX(pos),0)::int AS p FROM tracks')).rows[0];
  if (used.n + b.length > ALL) fail(400, 'The soundtrack is full. Remove a song first.');
  const title = name(req.query.title) || 'Untitled';
  const r = await pool.query('INSERT INTO tracks (title,type,size,data,pos,created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id', [title, type, b.length, b, used.p + 1, req.user.id]);
  await log(req.user, 'add_song', 'music', r.rows[0].id, { title }); res.status(201).json(await list());
}));
router.put('/level', route(async (req, res) => {
  const v = req.body.max; if (typeof v !== 'number' || !(v >= 0 && v <= 1)) fail(400, 'Choose a volume from 0 to 100');
  await setSetting('music_max', { level: v }); await log(req.user, 'music_volume', 'music', null, { level: Math.round(v * 100) }); res.json({ max: v });
}));
router.put('/:id', route(async (req, res) => {
  if (!uuid.test(req.params.id)) fail(404, 'Not found');
  const r = await pool.query('UPDATE tracks SET title=COALESCE($1,title),is_on=COALESCE($2,is_on) WHERE id=$3', [name(req.body.title), 'is_on' in req.body ? req.body.is_on === true : null, req.params.id]); if (!r.rowCount) fail(404, 'Not found');
  if (['up', 'down'].includes(req.body.move)) { const t = await list(), i = t.findIndex(x => x.id === req.params.id), j = i + (req.body.move === 'up' ? -1 : 1); if (t[j]) { [t[i], t[j]] = [t[j], t[i]]; for (const [n, x] of t.entries()) await pool.query('UPDATE tracks SET pos=$1 WHERE id=$2', [n + 1, x.id]); } }
  res.json(await list());
}));
router.delete('/:id', route(async (req, res) => { if (!uuid.test(req.params.id)) fail(404, 'Not found'); await pool.query('DELETE FROM tracks WHERE id=$1', [req.params.id]); res.json(await list()); }));
module.exports = router;
