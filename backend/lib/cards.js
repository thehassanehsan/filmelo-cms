// The team's board. Cards come from Trello through ORION, or are made here. A card that holds videos is a project.
const { pool } = require('../db/schema');

// Trello's own colour names
const PAINT = { green: '#2FA35A', yellow: '#E8C400', orange: '#FF8A1F', red: '#E5484D', purple: '#8B5CF6', blue: '#1F63E9', sky: '#22B8F0', lime: '#9BD800', pink: '#F0509B', black: '#3A4254' };
const paint = (name) => PAINT[String(name || '').split('_')[0]] || null;
const FALLBACK = Object.values(PAINT), hash = (s) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
const labelColor = (name) => paint(name) || FALLBACK[hash(name.toLowerCase()) % FALLBACK.length];
const same = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const key = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

// Trello wins only where Trello changed since last time
const syncBoard = async (db, board) => {
  const brands = (await db.query(`SELECT id,orion->>'trello' AS trello FROM brands WHERE COALESCE(orion->>'trello','')<>''`)).rows;
  const have = new Map((await db.query('SELECT * FROM cards WHERE orion_url IS NOT NULL')).rows.map(c => [c.orion_url, c])), seen = [];
  const projects = new Map((await db.query('SELECT id,orion_card FROM projects WHERE orion_card IS NOT NULL')).rows.map(p => [p.orion_card, p.id]));
  for (const l of board) {
    const brand = brands.find(b => same(b.trello, l.name))?.id || null;
    for (const [i, c] of l.cards.entries()) {
      if (!c.url || !c.name || seen.includes(c.url)) continue;
      seen.push(c.url);
      const said = { name: c.name, due: c.due ? c.due.slice(0, 10) : null, done: c.done, labels: c.labels, colors: c.colors || [], cover: c.cover || null, list: l.name, comments: c.comments };
      const tags = c.labels.map((n, j) => ({ n, c: paint(c.colors?.[j]) || labelColor(n), t: 1 }));
      let old = have.get(c.url); const project = projects.get(c.url) || null;
      if (!old && project) old = (await db.query('UPDATE cards SET orion_url=$1 WHERE project_id=$2 AND orion_url IS NULL RETURNING *', [c.url, project])).rows[0];
      if (!old) {
        const id = (await db.query(`INSERT INTO cards (brand_id,list_name,project_id,orion_url,title,due_date,stage,color,labels,pos,said) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING id`,
          [brand, l.name, project, c.url, c.name, said.due, c.done ? 'done' : project ? 'in_progress' : 'todo', paint(c.cover), JSON.stringify(tags), i, JSON.stringify(said)])).rows[0]?.id;
        if (id && !project) await syncChecks(db, id, c.items);
        continue;
      }
      const was = old.said || {}, diff = (k) => JSON.stringify(was[k] ?? null) !== JSON.stringify(said[k] ?? null), set = ['said=$2', 'gone=false'], v = [old.id, JSON.stringify(said)];
      const put = (col, val) => { v.push(val); set.push(`${col}=$${v.length}`); };
      if (project && !old.project_id) put('project_id', project);
      if (diff('name')) put('title', c.name);
      if (diff('due')) put('due_date', said.due);
      if (diff('done')) put('stage', c.done ? 'done' : 'in_progress');
      if (diff('cover') && (said.cover || was.cover)) put('color', paint(c.cover));
      if (diff('labels') || diff('colors')) put('labels', JSON.stringify([...tags.map(t => was.colors?.length || !diff('colors') ? old.labels.find(o => same(o.n, t.n)) || t : t), ...old.labels.filter(o => !o.t && !tags.some(t => same(t.n, o.n)))]));
      if (diff('list') || (!old.moved && old.brand_id !== brand)) { put('brand_id', brand); put('list_name', l.name); put('pos', i); set.push('moved=false'); }
      if (old.gone || set.length > 2 || diff('comments')) await db.query(`UPDATE cards SET ${set},updated_at=NOW() WHERE id=$1`, v);
      if (!project && !old.project_id) await syncChecks(db, old.id, c.items);
    }
  }
  if (seen.length) await db.query('UPDATE cards SET gone=true WHERE orion_url IS NOT NULL AND NOT gone AND NOT orion_url=ANY($1)', [seen]);
};
// The numbered list of a card that isn't a project
const syncChecks = async (db, id, items) => {
  if (!items?.length) return;
  const have = (await db.query('SELECT * FROM card_checks WHERE card_id=$1 AND orion_item IS NOT NULL', [id])).rows;
  for (const it of items) {
    const done = ['DONE', 'POSTED'].includes(it.status), old = have.find(h => h.orion_item === key(it.name));
    if (!old) await db.query('INSERT INTO card_checks (card_id,text,done,orion_item,orion_last) VALUES ($1,$2,$3,$4,$3)', [id, it.name, done, key(it.name)]);
    else if (old.orion_last !== done) await db.query('UPDATE card_checks SET done=$2,orion_last=$2 WHERE id=$1', [old.id, done]);
  }
};

// Every running project has a card, also one made on the Projects page
const addMissing = (db = pool) => db.query(`INSERT INTO cards (brand_id,project_id,orion_url,title,stage,pos,created_by)
  SELECT b.id,p.id,p.orion_card,p.title,'in_progress',-1,p.created_by FROM projects p JOIN brands b ON b.client_id=p.client_id
  WHERE p.status IN ('active','paused') AND p.archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM cards k WHERE k.project_id=p.id OR k.orion_url=p.orion_card) ON CONFLICT DO NOTHING`);

// First start after this was added: the board ORION last sent is turned into cards straight away
const fill = async (db) => {
  if ((await db.query('SELECT 1 FROM cards LIMIT 1')).rowCount) return;
  const board = (await db.query(`SELECT value FROM app_settings WHERE key='orion_board'`)).rows[0]?.value;
  if (Array.isArray(board)) await syncBoard(db, board);
  await addMissing(db);
};
module.exports = { syncBoard, addMissing, fill };
