const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');
const { canSeeClient, log, notify } = require('../lib/access');
const drive = require('../lib/drivefiles');

// Everything made for a client: each piece of work, what was decided, and its files on Google Drive.
// A client only ever receives their own, only after an admin shows it, and never the hidden parts.
const txt = (v, n) => blank(v) ? null : String(v).trim().slice(0, n);
const KINDS = ['doc', 'sheet', 'slides', 'pdf', 'text', 'video', 'image', 'audio', 'other'];
const uuid = /^[0-9a-f-]{36}$/i;

const topics = async (clientIds, all) => {
  const t = (await pool.query(`SELECT id,client_id,key,title,area,to_char(day,'YYYY-MM-DD') AS day,note,points,links,shown${all ? ',folder' : ''} FROM work_topics WHERE client_id=ANY($1)${all ? '' : ' AND shown'} ORDER BY day,created_at,title`, [clientIds])).rows;
  const f = (await pool.query(`SELECT id,topic_id,drive_id,title,kind,size::float8 AS size,shown,is_open FROM work_files WHERE topic_id=ANY($1)${all ? '' : ' AND shown'} ORDER BY pos,title`, [t.map(x => x.id)])).rows;
  return t.map(x => ({ ...x, links: x.links.filter(k => t.some(y => y.key === k)), files: f.filter(y => y.topic_id === x.id).map(({ topic_id, ...y }) => y) }));
};
const own = async (user) => (await pool.query('SELECT id,company_name AS name,color FROM clients WHERE user_id=$1 AND work_on ORDER BY archived_at NULLS FIRST,created_at DESC', [user.id])).rows;

router.use(auth);
router.get('/mine', requireRole('client'), route(async (req, res) => { const c = await own(req.user); res.json({ client: c[0] || null, topics: c.length ? await topics(c.map(x => x.id)) : [] }); }));

// Notes open right here. A client can only read one that is shown to them.
router.get('/file/:id/text', requireRole('admin', 'client'), route(async (req, res) => {
  if (!uuid.test(req.params.id)) fail(404, 'File not found');
  const f = (await pool.query('SELECT f.drive_id,f.kind,f.shown,t.shown AS topic,t.client_id,c.user_id,c.work_on FROM work_files f JOIN work_topics t ON t.id=f.topic_id JOIN clients c ON c.id=t.client_id WHERE f.id=$1', [req.params.id])).rows[0];
  const ok = f && f.kind === 'text' && (req.user.role === 'client' ? f.user_id === req.user.id && f.work_on && f.shown && f.topic : await canSeeClient(req.user, f.client_id));
  if (!ok) fail(404, 'File not found');
  res.json({ text: await drive.text(f.drive_id) });
}));

router.use(requireRole('admin'));
const client = async (user, id) => { if (!uuid.test(id) || !(await canSeeClient(user, id))) fail(404, 'Client not found'); return (await pool.query(`SELECT c.id,c.company_name AS name,c.color,c.work_on,c.user_id,u.name AS login,c.is_hidden,(SELECT b.id FROM brands b WHERE b.client_id=c.id LIMIT 1) AS brand_id FROM clients c LEFT JOIN users u ON u.id=c.user_id AND u.is_active WHERE c.id=$1`, [id])).rows[0]; };
const give = async (user, id) => { const c = await client(user, id), { is_hidden, ...rest } = c; return { client: rest, topics: await topics([c.id], true) }; };
const addFiles = async (db, topicId, list) => {
  let n = 0;
  for (const [i, f] of list.entries()) {
    if (!drive.ID.test(f.drive_id || f.id || '')) continue;
    const name = txt(f.title || f.name, 300) || 'File', kind = KINDS.includes(f.kind) ? f.kind : drive.kindOf(name), shown = 'shown' in f ? f.shown === true : drive.forClient(name, kind);
    const r = await db.query(`INSERT INTO work_files (topic_id,drive_id,title,kind,size,shown,pos) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT (topic_id,drive_id) DO UPDATE SET title=CASE WHEN work_files.edited THEN work_files.title ELSE EXCLUDED.title END,size=COALESCE(EXCLUDED.size,work_files.size) RETURNING (xmax=0) AS added`, [topicId, f.drive_id || f.id, name, kind, Number(f.size) > 0 ? Math.round(f.size) : null, shown, i]);
    n += r.rows[0].added ? 1 : 0;
  }
  return n;
};
const tx = async (fn) => { const db = await pool.connect(); try { await db.query('BEGIN'); const r = await fn(db); await db.query('COMMIT'); return r; } catch (e) { await db.query('ROLLBACK'); throw e; } finally { db.release(); } };

router.get('/:client', route(async (req, res) => res.json(await give(req.user, req.params.client))));
router.put('/:client', route(async (req, res) => {
  const c = await client(req.user, req.params.client);
  if ('user_id' in req.body) {
    const who = txt(req.body.user_id, 40);
    if (who && !(uuid.test(who) && (await pool.query(`SELECT 1 FROM users WHERE id=$1 AND role='client'`, [who])).rowCount)) fail(400, 'Choose a client login');
    await pool.query('UPDATE clients SET user_id=$1,updated_at=NOW() WHERE id=$2', [who, c.id]);
  }
  if ('on' in req.body) {
    const on = req.body.on === true;
    await pool.query('UPDATE clients SET work_on=$1 WHERE id=$2', [on, c.id]);
    if (on && !c.work_on && c.user_id) await notify(c.user_id, 'See everything we’ve made for you', 'Work done is open in your portal', 'info', 'work-done');
    await log(req.user, on ? 'show_work' : 'hide_work', 'client', c.id, { company_name: c.name }, !!c.is_hidden);
  }
  res.json(await give(req.user, c.id));
}));
// A prepared list: adds what is new and refreshes the rest. Anything changed here by hand stays as it was left.
router.post('/:client/list', route(async (req, res) => {
  const c = await client(req.user, req.params.client), list = req.body.topics;
  if (!Array.isArray(list) || !list.length || list.length > 400) fail(400, 'That file is not a Work done list');
  const n = await tx(async (db) => { let t = 0, f = 0;
    for (const x of list) {
      const key = txt(x.key, 120), title = txt(x.title, 200); if (!key || !title) fail(400, 'That file is not a Work done list');
      const day = /^\d{4}-\d\d-\d\d$/.test(x.day || '') ? x.day : null, words = (a, n2) => (Array.isArray(a) ? a : []).slice(0, 20).map(s => txt(s, n2)).filter(Boolean);
      const r = await db.query(`INSERT INTO work_topics (client_id,key,title,area,day,note,points,links,folder,shown) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT (client_id,key) DO UPDATE SET
        title=CASE WHEN work_topics.edited THEN work_topics.title ELSE EXCLUDED.title END,note=CASE WHEN work_topics.edited THEN work_topics.note ELSE EXCLUDED.note END,points=CASE WHEN work_topics.edited THEN work_topics.points ELSE EXCLUDED.points END,area=EXCLUDED.area,day=EXCLUDED.day,links=EXCLUDED.links,folder=EXCLUDED.folder RETURNING id,(xmax=0) AS added`,
      [c.id, key, title, txt(x.area, 60) || 'Other', day, txt(x.note, 4000), words(x.points, 400), words(x.links, 120), drive.idFrom(x.folder), x.shown !== false]);
      t += r.rows[0].added ? 1 : 0; f += await addFiles(db, r.rows[0].id, Array.isArray(x.files) ? x.files.slice(0, 500) : []);
    } return { topics: t, files: f }; });
  res.json({ ...(await give(req.user, c.id)), added: n });
}));
// A Drive folder that anyone with the link can open. Each folder inside it becomes its own piece of work.
const SHUT = 'Google Drive won’t show that folder yet. Share it with “Anyone with the link”, then try again.';
const DAY = /^(\d{4}-\d\d-\d\d)\s+/;
const readFolder = async (id, name) => { // one piece of work, with files in folders inside it
  const d = await drive.folder(id); if (!d) return null;
  const files = d.items.filter(i => !i.folder); for (const s of d.items.filter(i => i.folder).slice(0, 12)) files.push(...((await drive.folder(s.id))?.items || []).filter(i => !i.folder));
  const full = name || d.title || 'Drive folder'; return { id, title: full.replace(DAY, ''), day: full.match(DAY)?.[1] || null, files };
};
router.post('/:client/folder', route(async (req, res) => {
  const c = await client(req.user, req.params.client), id = drive.idFrom(req.body.link) || fail(400, 'Paste a Google Drive folder link');
  const top = await drive.folder(id) || fail(400, SHUT), inside = top.items.filter(i => i.folder && i.name.toLowerCase() !== 'files'), found = [];
  if (inside.length) { for (const f of inside.slice(0, 200)) found.push(await readFolder(f.id, f.name)); const loose = top.items.filter(i => !i.folder); if (loose.length) found.push({ id, title: top.title || 'Other files', day: null, files: loose }); } else found.push(await readFolder(id));
  const n = await tx(async (db) => { let t = 0, f = 0; for (const x of found.filter(Boolean)) { // new work waits for an admin to show it
    const r = await db.query(`INSERT INTO work_topics (client_id,key,title,area,day,folder,shown) VALUES ($1,$2,$3,'Other',COALESCE($4::date,CURRENT_DATE),$2,false) ON CONFLICT (client_id,key) DO UPDATE SET folder=EXCLUDED.folder RETURNING id,(xmax=0) AS added`, [c.id, x.id, x.title.slice(0, 200), x.day]);
    t += r.rows[0].added ? 1 : 0; f += await addFiles(db, r.rows[0].id, x.files); } return { topics: t, files: f }; });
  res.json({ ...(await give(req.user, c.id)), added: n });
}));
// Looks again: new files in folders that are open, and which files Google Drive lets people see
router.post('/:client/refresh', route(async (req, res) => {
  const c = await client(req.user, req.params.client); let files = 0;
  const each = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()); })); };
  await each((await pool.query('SELECT id,folder FROM work_topics WHERE client_id=$1 AND folder IS NOT NULL', [c.id])).rows, 4, async (t) => { const d = await readFolder(t.folder); if (d) files += await addFiles(pool, t.id, d.files); });
  await each((await pool.query('SELECT f.id,f.drive_id FROM work_files f JOIN work_topics t ON t.id=f.topic_id WHERE t.client_id=$1 AND f.shown AND t.shown', [c.id])).rows, 8, async (f) => { const open = await drive.isOpen(f.drive_id); if (open !== null) await pool.query('UPDATE work_files SET is_open=$1 WHERE id=$2', [open, f.id]); });
  res.json({ ...(await give(req.user, c.id)), added: { topics: 0, files } });
}));
router.put('/:client/topic/:id', route(async (req, res) => {
  const c = await client(req.user, req.params.client), b = req.body, sets = [], vals = [];
  const set = (k, v) => { vals.push(v); sets.push(`${k}=$${vals.length}`); };
  if ('title' in b) set('title', txt(b.title, 200) || fail(400, 'It needs a name'));
  if ('note' in b) set('note', txt(b.note, 4000)); if ('area' in b) set('area', txt(b.area, 60) || 'Other');
  if (sets.length) sets.push('edited=true'); if ('shown' in b) set('shown', b.shown === true);
  if (!sets.length || !uuid.test(req.params.id)) fail(400, 'Nothing to change');
  const r = await pool.query(`UPDATE work_topics SET ${sets} WHERE id=$${vals.length + 1} AND client_id=$${vals.length + 2}`, [...vals, req.params.id, c.id]); if (!r.rowCount) fail(404, 'Not found');
  res.json(await give(req.user, c.id));
}));
router.put('/:client/file/:id', route(async (req, res) => {
  const c = await client(req.user, req.params.client), b = req.body; if (!uuid.test(req.params.id)) fail(404, 'File not found');
  const r = await pool.query(`UPDATE work_files f SET shown=COALESCE($1,f.shown),title=COALESCE($2,f.title),edited=f.edited OR $2 IS NOT NULL FROM work_topics t WHERE t.id=f.topic_id AND f.id=$3 AND t.client_id=$4`, ['shown' in b ? b.shown === true : null, txt(b.title, 300), req.params.id, c.id]); if (!r.rowCount) fail(404, 'File not found');
  res.json(await give(req.user, c.id));
}));
module.exports = router;
