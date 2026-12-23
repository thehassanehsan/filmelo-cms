// The posted library: every post that went out, by brand and month
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, staff } = require('../middleware/auth');
const { fail, route, blank } = require('../lib/http');
const { rows } = require('../lib/brands');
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
