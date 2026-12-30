// The posted library: every post that went out, by brand and month
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, staff } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');
const { rows } = require('../lib/brands');
const { NAMES, monthFor } = require('../lib/months');
const { visible } = require('../lib/access');

router.use(auth, staff);
const COLS = `p.id,p.brand_id,to_char(p.posted_on,'YYYY-MM-DD') AS day,p.type,COALESCE(k.title,p.alias) AS alias,p.caption,p.url,p.picture,p.stats,k.id AS task_id`;
const FROM = `FROM posts p LEFT JOIN tasks k ON k.post_id=p.id AND k.status='done' AND k.posted_at IS NOT NULL`; // a linked video gives the post its name
router.get('/', route(async (req, res) => {
  const { brand, month, q } = req.query, seen = await rows(req.user); // only brands this person may see
  if (brand && !seen.some(b => b.id === brand)) fail(404, 'Brand not found');
  const ids = brand ? [brand] : seen.map(b => b.id);
  const months = (await pool.query(`SELECT to_char(posted_on,'YYYY-MM') AS month,COUNT(*)::int AS n FROM posts WHERE brand_id=ANY($1) GROUP BY 1 ORDER BY 1 DESC`, [ids])).rows;
  const counts = (await pool.query(`SELECT brand_id,COUNT(*)::int AS n FROM posts WHERE brand_id=ANY($1) GROUP BY 1`, [seen.map(b => b.id)])).rows;
  const at = /^\d{4}-(0[1-9]|1[0-2])$/.test(month || '') ? month : months[0]?.month, words = String(q || '').trim().slice(0, 80);
  const posts = words
    ? (await pool.query(`SELECT ${COLS} ${FROM} WHERE p.brand_id=ANY($1) AND strpos(lower(COALESCE(k.title,p.alias,'')||' '||p.caption),lower($2))>0 ORDER BY p.posted_at DESC LIMIT 200`, [ids, words])).rows
    : at ? (await pool.query(`SELECT ${COLS} ${FROM} WHERE p.brand_id=ANY($1) AND p.posted_on>=$2::date AND p.posted_on<$2::date+INTERVAL '1 month' ORDER BY p.posted_at DESC LIMIT 1000`, [ids, `${at}-01`])).rows : [];
  // the overview also shows posts someone ticked as live that Instagram hasn't told us about
  const ticked = brand || words || !at ? [] : (await pool.query(`SELECT 'tick-'||s.id AS id,s.brand_id,to_char(s.post_date,'YYYY-MM-DD') AS day,'Post' AS type,COALESCE(v.title,s.title) AS alias,'' AS caption,s.post_url AS url,v.id AS task_id FROM posting s LEFT JOIN LATERAL (SELECT t.id,t.title FROM tasks t JOIN projects q ON q.id=t.project_id JOIN brands b ON b.client_id=q.client_id WHERE b.id=s.brand_id AND t.posted_on=s.post_date AND t.status='done' AND t.posted_at IS NOT NULL AND ${visible(req.user, 'q')} ORDER BY t.created_at LIMIT 1) v ON true WHERE s.brand_id=ANY($1) AND s.checks->'live'->>'done'='true' AND s.post_date>=$2::date AND s.post_date<$2::date+INTERVAL '1 month'
    AND NOT EXISTS (SELECT 1 FROM posts p WHERE p.brand_id=s.brand_id AND p.posted_on=s.post_date)`, [ids, `${at}-01`])).rows;
  res.json({ ticked, months, month: words ? null : at || null, posts, brands: seen.map(b => ({ id: b.id, name: b.name, industry: b.industry, color: b.color, picture: b.orion?.picture || null, ig: b.orion?.ig || null, posts: counts.find(c => c.brand_id === b.id)?.n || 0 })) });
}));
// Pictures and carousels a brand has posted, so an admin can say which ones Filmelo made. Those become finished static posts on that month's project.
const STATIC = `p.type !~* '(reel|video|story|stories)'`;
const brandFor = async (req, id) => { if (req.user.role !== 'admin') fail(403, 'Only an admin can do that'); return (await rows(req.user)).find(b => b.id === id) || fail(404, 'Brand not found'); };
const statics = async (id) => (await pool.query(`SELECT ${COLS},COALESCE(k.from_post,false) AS from_post ${FROM} WHERE p.brand_id=$1 AND ${STATIC} ORDER BY p.posted_at DESC LIMIT 1000`, [id])).rows;
router.get('/statics', route(async (req, res) => res.json(await statics((await brandFor(req, req.query.brand)).id))));
// The project of the month it was posted in. A month without one gets it, so the work has somewhere to live.
const projectFor = async (req, b, day) => {
  const m = Number(day.slice(5, 7)) - 1, list = (await pool.query(`SELECT p.id,p.title,p.orion_title FROM projects p WHERE p.client_id=$1 AND p.archived_at IS NULL AND ${visible(req.user, 'p')} AND ABS(COALESCE(p.due_date,p.start_date,p.created_at::date)-$2::date)<=150 ORDER BY ABS(COALESCE(p.due_date,p.start_date,p.created_at::date)-$2::date),p.created_at DESC`, [b.client_id, day])).rows, hit = list.find(p => monthFor(p) === m);
  if (hit) return hit.id;
  const end = new Date(Date.UTC(Number(day.slice(0, 4)), m + 1, 0)).toISOString().slice(0, 10), now = new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 7);
  const id = (await pool.query(`INSERT INTO projects (title,client_id,status,start_date,due_date,created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`, [`Project ${NAMES[m][0].toUpperCase()}${NAMES[m].slice(1)}`, b.client_id, day.slice(0, 7) < now ? 'completed' : 'active', `${day.slice(0, 7)}-01`, end, req.user.id])).rows[0].id;
  await require('../lib/cards').addMissing(); return id;
};
const nameOf = (p) => p.alias || String(p.caption || '').split('\n').map(x => x.trim()).find(x => /[\p{L}\p{N}]/u.test(x))?.slice(0, 90) || `Static post, ${new Date(p.day).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`;
router.post('/statics', route(async (req, res) => {
  const b = await brandFor(req, req.body.brand), ids = (Array.isArray(req.body.ids) ? req.body.ids : []).filter(x => /^[0-9a-f-]{36}$/i.test(x)).slice(0, 300), on = req.body.on === true;
  if (!ids.length) fail(400, 'Choose a post first'); if (!b.client_id) fail(400, 'Add this brand as a client first');
  const list = (await statics(b.id)).filter(p => ids.includes(p.id) && !!p.task_id !== on);
  for (const p of list) {
    if (on) {
      const project = await projectFor(req, b, p.day), title = nameOf(p), at = (await pool.query('SELECT posted_at FROM posts WHERE id=$1', [p.id])).rows[0].posted_at;
      await pool.query('UPDATE tasks SET post_id=NULL WHERE post_id=$1', [p.id]); // an old link whose task was opened again
      // one already on the list under that name is the same design
      const twin = (await pool.query(`SELECT id FROM tasks WHERE project_id=$1 AND kind='static' AND posted_on IS NULL AND lower(trim(title))=lower($2) LIMIT 1`, [project, title])).rows[0];
      if (twin) await pool.query(`UPDATE tasks SET post_id=$2,posted_on=$3,posted_at=$4,completed_at=COALESCE(CASE WHEN status='done' THEN completed_at END,$4),status='done',updated_at=NOW() WHERE id=$1`, [twin.id, p.id, p.day, at]);
      else await pool.query(`INSERT INTO tasks (title,project_id,kind,status,completed_at,posted_at,posted_on,post_id,from_post,created_by) VALUES ($1,$2,'static','done',$3,$3,$4,$5,true,$6) ON CONFLICT DO NOTHING`, [title, project, at, p.day, p.id, req.user.id]);
    } else { // not ours after all: one that only came from its post goes again; real work just loses the link
      const gone = await pool.query(`DELETE FROM tasks t WHERE t.id=$1 AND t.from_post AND t.assigned_to IS NULL AND t.drive_link IS NULL AND COALESCE(t.monetary_value,0)=0 AND NOT EXISTS (SELECT 1 FROM task_comments c WHERE c.task_id=t.id) AND NOT EXISTS (SELECT 1 FROM task_viewers v WHERE v.task_id=t.id)`, [p.task_id]);
      if (!gone.rowCount) await pool.query('UPDATE tasks SET post_id=NULL,posted_on=NULL,posted_at=NULL,updated_at=NOW() WHERE id=$1', [p.task_id]);
    }
  }
  res.json(await statics(b.id));
}));
// Posts of one brand that no video is linked to yet, newest first
router.get('/free', route(async (req, res) => {
  if (req.user.role !== 'admin') fail(403, 'Only an admin can do that');
  if (!(await rows(req.user)).some(b => b.id === req.query.brand)) fail(404, 'Brand not found');
  res.json((await pool.query(`SELECT p.id,p.posted_on AS day,p.type,p.alias,left(p.caption,240) AS caption,p.picture FROM posts p WHERE p.brand_id=$1 AND NOT EXISTS (SELECT 1 FROM tasks k WHERE k.post_id=p.id AND k.status='done' AND k.posted_at IS NOT NULL) ORDER BY p.posted_at DESC LIMIT 60`, [req.query.brand])).rows);
}));
// The team's own name for a post. Empty goes back to the caption.
router.put('/:id', route(async (req, res) => {
  if (req.user.role !== 'admin') fail(403, 'Only an admin can change that');
  const tick = req.params.id.startsWith('tick-'), id = req.params.id.replace(/^tick-/, ''), alias = blank(req.body.alias) ? null : String(req.body.alias).trim().slice(0, 120), seen = (await rows(req.user)).map(b => b.id);
  if (!/^[0-9a-f-]{36}$/i.test(id)) fail(404, 'That post is no longer here');
  const r = await pool.query(tick ? 'UPDATE posting SET title=$1,updated_at=NOW() WHERE id=$2 AND brand_id=ANY($3)' : 'UPDATE posts SET alias=$1,updated_at=NOW() WHERE id=$2 AND brand_id=ANY($3)', [alias, id, seen]);
  if (!r.rowCount) fail(404, 'That post is no longer here');
  res.json({ id: req.params.id, alias });
}));
module.exports = router;
