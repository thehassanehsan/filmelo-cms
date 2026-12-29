// ORION is where brands, projects and videos come from. This turns its copy into Filmelo's own clients, projects and tasks.
// Trello wins only when Trello changes: a card moved here stays where it was put until its line in Trello says something new.
const STATUS = { DONE: 'done', POSTED: 'done', EDIT: 'in_progress', REV: 'review' };

const COLORS = ['#0FB5B0', '#E86A33', '#7B6CF6', '#D9A400', '#E0457B', '#2F9E5B', '#3C7DD9', '#B4573A'];
const GUESS = [['Cafe', /\b(coffee|cafe|café|matcha|latte|espresso|bakes?)\b/gi], ['Bakery', /\b(bakery|bakers?|sweets|mithai|cakes?|pastr(y|ies)|dessert)\b/gi], ['Home services', /\b(renovation|maintenance|plumb\w*|electrical|hvac|villa|apartment)\b/gi], ['Restaurant', /\b(restaurant|kitchen|karahi|biryani|nihari|grill|chicken|burger|tacos?|buffet|halal|bbq|kebab|food)\b/gi]];
const industry = (name, data) => {
  const own = GUESS.find(([, r]) => new RegExp(r.source, 'i').test(name)); if (own) return own[0];
  const words = (data.posts || []).map(p => p.caption).join(' '), best = GUESS.map(([k, r]) => [k, (words.match(r) || []).length]).sort((a, b) => b[1] - a[1])[0];
  return best[1] ? best[0] : null;
};
const key = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();

const syncBrand = async (db, brand, name, data) => {
  let clientId = brand.client_id;
  if (!clientId) {
    const n = Number((await db.query('SELECT COUNT(*) FROM brands WHERE orion_key IS NOT NULL AND client_id IS NOT NULL')).rows[0].count);
    clientId = (await db.query(`INSERT INTO clients (company_name,industry,color,status,is_hidden) VALUES ($1,$2,$3,'active',$4) RETURNING id`, [name, industry(name, data), COLORS[n % COLORS.length], brand.is_hidden])).rows[0].id;
    await db.query('UPDATE brands SET client_id=$1,is_hidden=false WHERE id=$2', [clientId, brand.id]); // the client carries the privacy from here on
  } else await db.query('UPDATE clients SET industry=$2 WHERE id=$1 AND industry IS NULL', [clientId, industry(name, data)]);

  const cards = (data.cards || []).filter(c => c.url && /^project\b/i.test(c.name));
  const p0 = data.project; // the current month always has its items, even from an older ORION
  if (p0?.url && !cards.some(c => c.url === p0.url)) cards.push({ url: p0.url, name: p0.name, items: p0.items, checklist: { done: p0.done, total: p0.total } });
  for (const c of cards) {
    const items = (c.url === p0?.url && p0.items?.length ? p0.items : c.items) || []; // this month's also says what was posted
    const total = c.checklist?.total || items.length, done = c.checklist?.total ? c.checklist.done : items.filter(i => STATUS[i.status] === 'done').length;
    const state = c.done || (total > 0 && done >= total) ? 'completed' : 'active';
    const old = (await db.query('SELECT p.id,p.orion_last,(SELECT b.client_id FROM cards k JOIN brands b ON b.id=k.brand_id WHERE k.project_id=p.id AND k.moved) AS moved_to FROM projects p WHERE p.orion_card=$1', [c.url])).rows[0];
    let id = old?.id;
    // made here first, with the same name: Trello's card joins that project instead of making a second one
    if (!old) { const twin = (await db.query(`UPDATE projects SET orion_card=$1 WHERE id=(SELECT id FROM projects WHERE client_id=$2 AND orion_card IS NULL AND archived_at IS NULL AND lower(trim(title))=lower(trim($3::text)) AND created_at>NOW()-INTERVAL '120 days' ORDER BY created_at DESC LIMIT 1) RETURNING id`, [c.url, clientId, c.name])).rows[0]; if (twin) id = twin.id; }
    if (old) await db.query(`UPDATE projects SET title=CASE WHEN COALESCE(orion_title,'')<>$2::text THEN $2::text ELSE title END,orion_title=$2::text,due_date=CASE WHEN orion_title IS NULL OR orion_due IS DISTINCT FROM $3::date THEN $3::date ELSE due_date END,orion_due=$3::date,client_id=$4,status=CASE WHEN COALESCE(orion_last,'')<>$5::text THEN $5::text ELSE status END,orion_last=$5::text,updated_at=CASE WHEN COALESCE(orion_title,'')<>$2::text OR COALESCE(orion_last,'')<>$5::text THEN NOW() ELSE updated_at END WHERE id=$1`, [id, c.name, c.due ? c.due.slice(0, 10) : null, old.moved_to || clientId, state]);
    else if (!id) id = (await db.query(`INSERT INTO projects (title,client_id,status,due_date,orion_card,orion_last,orion_title,orion_due) VALUES ($1,$2,$3::text,$4::date,$5,$3::text,$1,$4::date) RETURNING id`, [c.name, clientId, state, c.due ? c.due.slice(0, 10) : null, c.url])).rows[0].id;
    if ('planned' in c) await db.query('UPDATE projects SET orion_planned=$2 WHERE id=$1 AND orion_planned IS DISTINCT FROM $2::int', [id, c.planned]);
    if (items.length) await syncItems(db, id, items);
  }
};

const syncItems = async (db, projectId, items) => {
  const have = (await db.query(`SELECT t.id,t.orion_item,t.orion_last,t.orion_pos,(t.assigned_to IS NOT NULL OR COALESCE(t.monetary_value,0)>0 OR t.drive_link IS NOT NULL OR t.shoot_id IS NOT NULL OR t.shot_at IS NOT NULL OR t.posted_on IS NOT NULL OR EXISTS (SELECT 1 FROM task_comments c WHERE c.task_id=t.id)) AS used FROM tasks t WHERE t.project_id=$1 AND t.orion_item IS NOT NULL ORDER BY t.orion_pos`, [projectId])).rows;
  const gone = new Set((await db.query('SELECT orion_gone FROM projects WHERE id=$1', [projectId])).rows[0]?.orion_gone || []);
  const free = new Set(have), match = new Map();
  items.forEach((it, i) => { const t = [...free].find(x => x.orion_item === key(it.name)); if (t) { match.set(i, t); free.delete(t); } });
  items.forEach((it, i) => { if (match.has(i)) return; const t = [...free].find(x => x.orion_pos === i); if (t) { match.set(i, t); free.delete(t); } }); // renamed in Trello
  // a video written here first, under the same name, is the same video
  const own = (await db.query(`SELECT id,title FROM tasks WHERE project_id=$1 AND orion_item IS NULL AND kind='video'`, [projectId])).rows;
  for (const [i, it] of items.entries()) {
    if (!match.has(i)) { const j = own.findIndex(x => key(x.title) === key(it.name)); if (j >= 0) { const [t] = own.splice(j, 1); await db.query('UPDATE tasks SET orion_item=$2,orion_last=$3,orion_pos=$4 WHERE id=$1', [t.id, key(it.name), it.posted ? 'POSTED' : it.status || '', i]); continue; } }
    if (gone.has(key(it.name))) continue;
    const said = it.posted ? 'POSTED' : it.status || '', status = STATUS[said] || 'todo', t = match.get(i);
    if (!t) await db.query(`INSERT INTO tasks (title,project_id,status,completed_at,posted_at,orion_item,orion_last,orion_pos) VALUES ($1,$2,$3::text,CASE WHEN $3::text='done' THEN NOW() END,CASE WHEN $5::text='POSTED' THEN NOW() END,$4,$5::text,$6)`, [it.name, projectId, status, key(it.name), said, i]);
    else if (t.orion_item !== key(it.name) || t.orion_last !== said || t.orion_pos !== i) await db.query(`UPDATE tasks SET title=CASE WHEN orion_item<>$2::text THEN $3 ELSE title END,orion_item=$2::text,orion_pos=$4,
      status=CASE WHEN orion_last<>$5::text THEN $6::text ELSE status END,completed_at=CASE WHEN orion_last<>$5::text AND $6::text='done' THEN COALESCE(completed_at,NOW()) ELSE completed_at END,posted_at=CASE WHEN orion_last<>$5::text AND $5::text='POSTED' THEN COALESCE(posted_at,NOW()) WHEN orion_last<>$5::text AND $6::text<>'done' THEN NULL ELSE posted_at END,post_id=CASE WHEN orion_last<>$5::text AND $6::text<>'done' THEN NULL ELSE post_id END,posted_on=CASE WHEN orion_last<>$5::text AND $6::text<>'done' THEN NULL ELSE posted_on END,orion_last=$5::text,updated_at=NOW() WHERE id=$1`, [t.id, key(it.name), it.name, i, said, status]);
  }
  // Gone from Trello: an untouched task goes too; one someone was given, is paid for or talked about stays as a normal task
  for (const t of free) await db.query(t.used ? 'UPDATE tasks SET orion_item=NULL WHERE id=$1' : 'DELETE FROM tasks WHERE id=$1', [t.id]);
};

// Once only: ORION's brands take over, and everything that was here before goes to the archive
const takeOver = async (db) => {
  const at = (await db.query('SELECT NOW() AS at')).rows[0].at;
  const c = await db.query(`UPDATE clients c SET archived_at=$1 WHERE archived_at IS NULL AND NOT EXISTS (SELECT 1 FROM brands b WHERE b.client_id=c.id AND b.orion_key IS NOT NULL) RETURNING id`, [at]);
  const p = await db.query(`UPDATE projects SET archived_at=$1 WHERE archived_at IS NULL AND client_id IS NOT NULL AND orion_card IS NULL RETURNING id`, [at]);
  return { at: at.toISOString(), clients: c.rows.map(r => r.id), projects: p.rows.map(r => r.id) };
};
module.exports = { syncBrand, takeOver };
