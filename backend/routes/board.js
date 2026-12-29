// The board: one list per client, cards that open, and videos that are tasks everywhere else
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireRole, staff } = require('../middleware/auth');
const { fail, route, blank, clean } = require('../lib/http');
const { leftover } = require('../lib/months');
const { footage } = require('../lib/stages');
const { current, visible, person, named, initialled, log, notify } = require('../lib/access');
const { getSetting } = require('../lib/settings');
const { rows } = require('../lib/brands');
const { addMissing } = require('../lib/cards');
const tasks = require('./tasks');

const STAGES = ['todo', 'in_progress', 'review', 'done'], FLAGS = ['urgent', 'waiting', 'stuck', 'star'];
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const hex = (v) => { const c = clean(v); if (c === null) return null; return /^#[0-9a-f]{6}$/i.test(c) ? c.toUpperCase() : fail(400, 'That colour is not valid'); };
const uuid = (v) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v || '');

const FROM = 'FROM cards k LEFT JOIN brands b ON b.id=k.brand_id LEFT JOIN projects p ON p.id=k.project_id LEFT JOIN clients c ON c.id=COALESCE(p.client_id,b.client_id)';
// Everyone on the team sees every client's cards, so they can choose what to make. Hidden clients stay hidden; cards outside any client's list are for admins
const may = (user) => `${visible(user, 'b', 'c', 'p')} AND ${current(user, 'c', 'p')} AND ${user.role === 'admin' ? 'TRUE' : `(k.brand_id IS NOT NULL AND b.is_active)`}`;
const COLS = (user) => `k.id,k.brand_id,k.list_name,k.project_id,k.orion_url AS url,COALESCE(p.title,k.title) AS title,CASE WHEN p.id IS NULL THEN k.due_date ELSE p.due_date END AS due_date,k.notes,k.flag,k.color,k.labels,k.pos,k.created_at,
  ARRAY(SELECT u.id FROM users u WHERE u.id=ANY(k.people) AND u.is_active AND ${person(user)}) AS people,
  CASE WHEN p.status='completed' THEN 'done' WHEN p.id IS NOT NULL AND k.stage='done' THEN 'in_progress' ELSE k.stage END AS stage,
  COALESCE((k.said->>'comments')::int,0)+(SELECT COUNT(*) FROM card_notes n WHERE n.card_id=k.id)::int AS comments,
  (SELECT COUNT(*) FROM tasks t WHERE t.project_id=k.project_id AND t.kind<>'static')::int AS videos,(SELECT COUNT(*) FROM tasks t WHERE t.project_id=k.project_id AND t.kind<>'static' AND t.status='done')::int AS videos_done,
  (SELECT COUNT(*) FROM tasks t WHERE t.project_id=k.project_id AND t.kind='static')::int AS statics,(SELECT COUNT(*) FROM tasks t WHERE t.project_id=k.project_id AND t.kind='static' AND t.status='done')::int AS statics_done,
  (SELECT json_agg(json_build_object('id',t.id,'title',t.title,'status',t.status,'posted',t.status='done' AND t.posted_at IS NOT NULL,'kind',t.kind,'footage',${footage()},'assigned_to',t.assigned_to,'assignee_name',${named(user)},'assignee_initials',${initialled(user)}) ORDER BY t.kind DESC,t.orion_pos NULLS LAST,t.created_at) FROM tasks t LEFT JOIN users u ON u.id=t.assigned_to WHERE t.project_id=k.project_id AND p.status<>'completed' AND NOT ${leftover('t', 'p')}) AS items,
  (SELECT COUNT(*) FROM tasks t WHERE t.project_id=k.project_id AND t.status<>'done' AND t.assigned_to IS NULL)::int AS nobody,ARRAY(SELECT DISTINCT t.assigned_to FROM tasks t JOIN users u ON u.id=t.assigned_to WHERE t.project_id=k.project_id AND ${person(user)}) AS makers,
  (SELECT COUNT(*) FROM card_checks x WHERE x.card_id=k.id)::int AS checks,(SELECT COUNT(*) FROM card_checks x WHERE x.card_id=k.id AND x.done)::int AS checks_done${user.sees_private ? `,(COALESCE(b.is_hidden,false) OR COALESCE(c.is_hidden,false) OR COALESCE(p.is_hidden,false)) AS is_private` : ''}`;
const find = async (user, where, params = []) => (await pool.query(`SELECT ${COLS(user)} ${FROM} WHERE ${may(user)} AND ${where} ORDER BY k.pos,k.created_at DESC`, params)).rows;
const HERE = 'k.archived_at IS NULL AND (NOT k.gone OR k.touched_at IS NOT NULL)';
const one = async (user, id) => (uuid(id) && (await find(user, 'k.id=$1', [id]))[0]) || fail(404, 'That card is no longer here');

router.use(auth, staff);
const admin = requireRole('admin');

// One short code that changes when anything on screen might have changed, so open pages know when to look again
router.get('/pulse', route(async (req, res) => {
  const at = (t, more = '') => `(SELECT CONCAT(COUNT(*),'|',MAX(updated_at)${more}) FROM ${t})`;
  const r = await pool.query(`SELECT md5(CONCAT_WS('/',${at('tasks')},${at('projects')},${at('clients')},${at('posting')},${at('cards', ",'|',MAX(touched_at)")},(SELECT CONCAT(COUNT(*),'|',COUNT(*) FILTER (WHERE done)) FROM card_checks),(SELECT COUNT(*) FROM card_notes),(SELECT COUNT(*) FROM task_comments),(SELECT CONCAT(COUNT(*),'|',COUNT(*) FILTER (WHERE is_active)) FROM brands),(SELECT CONCAT(COUNT(*),'|',COUNT(*) FILTER (WHERE is_active)) FROM users),(SELECT COUNT(*) FROM notifications WHERE user_id=$1 AND NOT is_read AND NOT is_cleared))) AS p`, [req.user.id]);
  res.json({ pulse: r.rows[0].p });
}));
router.get('/', route(async (req, res) => {
  await addMissing();
  const [brands, cards, sent, link] = await Promise.all([rows(req.user.role === 'admin' ? req.user : { ...req.user, role: 'admin' }), find(req.user, HERE), getSetting('orion_board', []), getSetting('orion_link')]);
  const order = sent.map(l => l.name), place = (n) => { const i = order.findIndex(x => same(x, n)); return i < 0 ? 999 : i; };
  const own = req.user.role === 'admin' ? null : new Set((await rows(req.user)).map(b => b.id));
  const lists = brands.filter(b => !own || (b.is_active && b.client_status !== 'inactive')).map(b => ({ key: b.id, name: b.name, at: place(b.orion?.trello || b.name), brand: { id: b.id, client_id: b.client_id, name: b.name, industry: b.industry, color: b.color, picture: b.orion?.picture || null, active: b.is_active && b.client_status !== 'inactive', open: !own || own.has(b.id) }, cards: cards.filter(c => c.brand_id === b.id) }));
  if (req.user.role === 'admin') {
    // a list that belongs to a brand this person can't see is never shown, not even its name
    const taken = (await pool.query(`SELECT orion->>'trello' AS t FROM brands WHERE orion->>'trello'<>''`)).rows.map(r => r.t), loose = cards.filter(c => !c.brand_id);
    for (const n of [...new Set([...order, ...loose.map(c => c.list_name || 'Other')])].filter(n => !taken.some(t => same(t, n)))) lists.push({ key: `n:${n}`, name: n, at: place(n), brand: null, cards: loose.filter(c => same(c.list_name || 'Other', n)) });
  }
  res.json({ lists: lists.sort((a, b) => a.at - b.at || a.name.localeCompare(b.name)).map(({ at, ...l }) => l), read_at: link?.trelloAt || null });
}));
// Put away: gone from the board, never deleted
router.get('/away', admin, route(async (req, res) => {
  const r = await pool.query(`SELECT k.id,COALESCE(p.title,k.title) AS title,COALESCE(c.company_name,b.name,k.list_name) AS list,k.color,COALESCE(k.archived_at,p.archived_at) AS at ${FROM} WHERE ${visible(req.user, 'b', 'c', 'p')} AND c.archived_at IS NULL AND (k.archived_at IS NOT NULL OR p.archived_at IS NOT NULL) ORDER BY at DESC LIMIT 200`);
  res.json(r.rows);
}));
router.put('/away/:id', admin, route(async (req, res) => {
  const r = uuid(req.params.id) && (await pool.query(`SELECT k.id,k.project_id ${FROM} WHERE k.id=$1 AND ${visible(req.user, 'b', 'c', 'p')}`, [req.params.id])).rows[0] || fail(404, 'That card is no longer here'), away = req.body.away === true;
  if (r.project_id) await pool.query(`UPDATE projects SET archived_at=${away ? 'NOW()' : 'NULL'} WHERE id=$1`, [r.project_id]); // its videos go with it
  await pool.query(`UPDATE cards SET archived_at=${away ? 'NOW()' : 'NULL'},touched_at=NOW() WHERE id=$1`, [r.id]);
  res.json({ ok: true });
}));
// "Make every December card purple"
router.put('/color', admin, route(async (req, res) => {
  const color = hex(req.body.color), word = String(req.body.word || '').trim().toLowerCase();
  if (!/^[a-z]{3,12}$/.test(word)) fail(400, 'Choose a month');
  const ids = (await find(req.user, HERE)).filter(c => new RegExp(`\\b${word}\\b`, 'i').test(c.title)).map(c => c.id);
  await pool.query('UPDATE cards SET color=$1,touched_at=NOW() WHERE id=ANY($2)', [color, ids]);
  res.json({ changed: ids.length });
}));

const brandFor = async (user, key) => {
  if (String(key).startsWith('n:')) return { brand_id: null, client_id: null, list_name: String(key).slice(2, 122) };
  const b = uuid(key) && (await rows(user, 'b.id=$1', [key]))[0] || fail(400, 'That list no longer exists');
  return { brand_id: b.id, client_id: b.client_id, list_name: null };
};
const line = async (user, at, id, after) => { // put a card in its place and number the list again
  const ids = (await find(user, `${HERE} AND ${at.brand_id ? 'k.brand_id=$1' : `k.brand_id IS NULL AND lower(COALESCE(k.list_name,'Other'))=lower($1)`}`, [at.brand_id || at.list_name])).map(c => c.id).filter(x => x !== id);
  const i = after ? ids.indexOf(after) + 1 : 0; ids.splice(after && !i ? ids.length : i, 0, id);
  await pool.query('UPDATE cards k SET pos=o.n FROM unnest($1::uuid[]) WITH ORDINALITY o(id,n) WHERE k.id=o.id', [ids]);
};
router.post('/cards', admin, route(async (req, res) => {
  if (blank(req.body.title)) fail(400, 'Give the card a name');
  const at = await brandFor(req.user, req.body.list);
  const id = (await pool.query('INSERT INTO cards (brand_id,list_name,title,color,pos,touched_at,created_by) VALUES ($1,$2,$3,$4,(SELECT COALESCE(MAX(pos),0)+1 FROM cards WHERE brand_id IS NOT DISTINCT FROM $1),NOW(),$5) RETURNING id', [at.brand_id, at.list_name, req.body.title.trim().slice(0, 255), hex(req.body.color), req.user.id])).rows[0].id;
  const c = await one(req.user, id); await log(req.user, 'create_card', 'card', id, { title: c.title }, !!c.is_private);
  res.status(201).json(c);
}));
const full = async (user, id) => {
  const c = await one(user, id);
  const [videos, checks, notes] = await Promise.all([
    c.project_id ? pool.query(`SELECT t.id,t.title,t.status,t.due_date,t.priority,t.assigned_to,${user.role === 'admin' ? 't.monetary_value,' : ''}t.kind,(t.status='done' AND t.posted_at IS NOT NULL) AS posted,t.drive_link,t.posted_on,${footage()} AS footage,(SELECT s.day FROM shoots s WHERE s.id=t.shoot_id) AS shoot_day,${named(user)} AS assignee_name,${initialled(user)} AS assignee_initials FROM tasks t LEFT JOIN users u ON u.id=t.assigned_to WHERE t.project_id=$1 ORDER BY t.orion_pos NULLS LAST,t.created_at`, [c.project_id]).then(r => r.rows) : [],
    pool.query(`SELECT x.id,x.list,x.text,x.done,${named(user)} AS by FROM card_checks x LEFT JOIN users u ON u.id=x.done_by WHERE x.card_id=$1 ORDER BY x.created_at`, [c.id]).then(r => r.rows),
    pool.query(`SELECT n.id,n.content,n.created_at,n.user_id,COALESCE(${named(user)},'Former member') AS name,${initialled(user)} AS initials FROM card_notes n LEFT JOIN users u ON u.id=n.user_id WHERE n.card_id=$1 ORDER BY n.created_at DESC`, [c.id]).then(r => r.rows)]);
  return { ...c, video_list: videos, check_list: checks, notes_list: notes };
};
router.get('/cards/:id', route(async (req, res) => res.json(await full(req.user, req.params.id))));

// Nobody hears about a card they aren't allowed to know of
const reach = async (id, card) => {
  const u = (await pool.query(`SELECT id,role,name,is_super AS sees_private FROM users WHERE id=$1 AND is_active AND role<>'client'`, [id])).rows[0];
  return u && (await find(u, 'k.id=$1', [card]))[0] ? u : null;
};
const tell = async (req, c, id, title, body) => { if (id !== req.user.id && await reach(id, c.id)) await notify(id, title, body, 'card', `trello?card=${c.id}`); };
const me = (req) => req.user.is_hidden ? 'Someone' : req.user.name;

router.put('/cards/:id', route(async (req, res) => {
  const old = await one(req.user, req.params.id), b = req.body, set = ['touched_at=NOW()', 'updated_at=NOW()'], v = [old.id], pset = [], pv = [old.project_id];
  const put = (col, val) => { v.push(val); set.push(`${col}=$${v.length}`); }, proj = (col, val) => { pv.push(val); pset.push(`${col}=$${pv.length}`); };
  if (req.user.role !== 'admin' && Object.keys(b).some(k => k !== 'flag')) fail(403, 'Only an admin can change that');
  if ('flag' in b) put('flag', b.flag ? FLAGS.includes(b.flag) ? b.flag : fail(400, 'That flag does not exist') : null);
  if ('title' in b) { if (blank(b.title)) fail(400, 'Give the card a name'); put('title', b.title.trim().slice(0, 255)); if (old.project_id) proj('title', b.title.trim().slice(0, 255)); }
  if ('due_date' in b) { const d = clean(b.due_date); put('due_date', d); if (old.project_id) proj('due_date', d); }
  if ('stage' in b) { if (!STAGES.includes(b.stage)) fail(400, 'That stage does not exist'); put('stage', b.stage); if (old.project_id && (b.stage === 'done') !== (old.stage === 'done')) proj('status', b.stage === 'done' ? 'completed' : 'active'); }
  if ('notes' in b) put('notes', clean(b.notes));
  if ('color' in b) put('color', hex(b.color));
  if ('labels' in b) put('labels', JSON.stringify((Array.isArray(b.labels) ? b.labels : []).filter(l => !blank(l?.n)).slice(0, 12).map(l => ({ n: String(l.n).trim().slice(0, 40), c: hex(l.c) || '#7C4DF2', ...(l.t ? { t: 1 } : {}) }))));
  let added = [];
  if ('people' in b) {
    const want = (Array.isArray(b.people) ? b.people : []).filter(uuid), ok = (await pool.query(`SELECT u.id FROM users u WHERE u.id=ANY($1) AND u.role<>'client' AND u.is_active AND ${person(req.user)}`, [want])).rows.map(r => r.id);
    put('people', ok); added = ok.filter(x => !old.people.includes(x));
  }
  await pool.query(`UPDATE cards SET ${set} WHERE id=$1`, v);
  if (pset.length) await pool.query(`UPDATE projects SET ${pset},updated_at=NOW() WHERE id=$1`, pv);
  const c = await full(req.user, old.id);
  for (const id of added) await tell(req, c, id, 'You are on a card', c.title);
  res.json(c);
}));
router.put('/cards/:id/move', admin, route(async (req, res) => {
  const c = await one(req.user, req.params.id), at = await brandFor(req.user, req.body.list), after = uuid(req.body.after) ? req.body.after : null;
  if (at.brand_id !== c.brand_id || (!at.brand_id && !same(at.list_name, c.list_name))) {
    await pool.query('UPDATE cards SET brand_id=$1,list_name=$2,moved=true,touched_at=NOW() WHERE id=$3', [at.brand_id, at.list_name, c.id]);
    if (c.project_id) await pool.query('UPDATE projects SET client_id=$1,updated_at=NOW() WHERE id=$2', [at.client_id, c.project_id]); // its videos now belong to this client
  }
  await line(req.user, at, c.id, after); res.json({ ok: true });
}));

// A video on a card is a task. The first one turns the card into a project.
router.post('/cards/:id/videos', admin, route(async (req, res) => {
  const c = await one(req.user, req.params.id); if (blank(req.body.title)) fail(400, 'What is the video called?');
  let project = c.project_id;
  if (!project) {
    const client = (await pool.query('SELECT client_id FROM brands WHERE id=$1', [c.brand_id])).rows[0]?.client_id || null;
    project = (await pool.query(`INSERT INTO projects (title,client_id,status,due_date,orion_card,orion_title,created_by) VALUES ($1,$2,$3,$4::date,$5,$1,$6) RETURNING id`, [c.title, client, c.stage === 'done' ? 'completed' : 'active', c.due_date, c.url, req.user.id])).rows[0].id;
    await pool.query('UPDATE cards SET project_id=$1,touched_at=NOW() WHERE id=$2', [project, c.id]);
  } else if (c.stage === 'done') await pool.query(`UPDATE projects SET status='active',updated_at=NOW() WHERE id=$1`, [project]); // new work opens it again
  await tasks.create(req, { title: req.body.title, kind: req.body.kind === 'static' ? 'static' : 'video', project_id: project, assigned_to: req.body.assigned_to || null, due_date: req.body.due_date || null });
  res.status(201).json(await full(req.user, c.id));
}));

router.post('/cards/:id/checks', route(async (req, res) => {
  const c = await one(req.user, req.params.id), list = String(clean(req.body.list) || 'Checklist').slice(0, 80);
  if (blank(req.body.text)) fail(400, 'Write the step first');
  if (c.checks >= 200) fail(400, 'That is a lot of steps. Use another card.');
  await pool.query('INSERT INTO card_checks (card_id,list,text) VALUES ($1,$2,$3)', [c.id, list, req.body.text.trim().slice(0, 300)]);
  await pool.query('UPDATE cards SET touched_at=NOW() WHERE id=$1', [c.id]);
  res.status(201).json(await full(req.user, c.id));
}));
router.put('/cards/:id/checks/:check', route(async (req, res) => {
  const c = await one(req.user, req.params.id); if (!uuid(req.params.check)) fail(404, 'That step is no longer here');
  if ('text' in req.body) { if (req.user.role !== 'admin') fail(403, 'Only an admin can change that'); if (blank(req.body.text)) fail(400, 'Write the step first'); await pool.query('UPDATE card_checks SET text=$1 WHERE id=$2 AND card_id=$3', [req.body.text.trim().slice(0, 300), req.params.check, c.id]); }
  if ('done' in req.body) await pool.query('UPDATE card_checks SET done=$1,done_by=$2 WHERE id=$3 AND card_id=$4', [req.body.done === true, req.body.done === true ? req.user.id : null, req.params.check, c.id]);
  await pool.query('UPDATE cards SET touched_at=NOW() WHERE id=$1', [c.id]);
  res.json(await full(req.user, c.id));
}));
router.delete('/cards/:id/checks/:check', admin, route(async (req, res) => {
  const c = await one(req.user, req.params.id);
  if (uuid(req.params.check)) await pool.query('DELETE FROM card_checks WHERE id=$1 AND card_id=$2', [req.params.check, c.id]);
  res.json(await full(req.user, c.id));
}));

router.post('/cards/:id/notes', route(async (req, res) => {
  const c = await one(req.user, req.params.id); if (blank(req.body.content)) fail(400, 'Write something first');
  const text = req.body.content.trim().slice(0, 5000);
  await pool.query('INSERT INTO card_notes (card_id,user_id,content) VALUES ($1,$2,$3)', [c.id, req.user.id, text]);
  // an admin who mentions someone also lets them open the card
  const asked = [...new Set(Array.isArray(req.body.mentions) ? req.body.mentions : [])].filter(uuid).slice(0, 20);
  const named = (await pool.query(`SELECT u.id,u.name FROM users u WHERE u.id=ANY($1) AND u.role<>'client' AND u.is_active AND ${person(req.user)}`, [asked])).rows.filter(u => text.toLowerCase().includes(`@${u.name.toLowerCase()}`)).map(u => u.id);
  if (req.user.role === 'admin' && named.length) await pool.query('UPDATE cards SET people=ARRAY(SELECT DISTINCT unnest(people||$1::uuid[])),touched_at=NOW() WHERE id=$2', [named.filter(x => x !== req.user.id), c.id]);
  for (const id of named) await tell(req, c, id, `${me(req)} mentioned you`, `${c.title}: ${text.slice(0, 120)}`);
  for (const id of c.people.filter(x => !named.includes(x))) await tell(req, c, id, `${me(req)} commented`, `${c.title}: ${text.slice(0, 120)}`);
  res.status(201).json(await full(req.user, c.id));
}));
router.delete('/cards/:id/notes/:note', route(async (req, res) => {
  const c = await one(req.user, req.params.id);
  if (uuid(req.params.note)) await pool.query(`DELETE FROM card_notes WHERE id=$1 AND card_id=$2 AND (user_id=$3 OR $4)`, [req.params.note, c.id, req.user.id, req.user.role === 'admin']);
  res.json(await full(req.user, c.id));
}));
module.exports = router;
