// The posted library: every post that went out, by brand and month
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, staff } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { rows } = require('../lib/brands');

router.use(auth, staff);
const COLS = `p.id,p.brand_id,to_char(p.posted_on,'YYYY-MM-DD') AS day,p.type,p.caption,p.url,p.picture,p.stats`;
router.get('/', route(async (req, res) => {
  const { brand, month, q } = req.query, seen = await rows(req.user); // only brands this person may see
  if (brand && !seen.some(b => b.id === brand)) fail(404, 'Brand not found');
  const ids = brand ? [brand] : seen.map(b => b.id);
  const months = (await pool.query(`SELECT to_char(posted_on,'YYYY-MM') AS month,COUNT(*)::int AS n FROM posts WHERE brand_id=ANY($1) GROUP BY 1 ORDER BY 1 DESC`, [ids])).rows;
  const counts = (await pool.query(`SELECT brand_id,COUNT(*)::int AS n FROM posts WHERE brand_id=ANY($1) GROUP BY 1`, [seen.map(b => b.id)])).rows;
  const at = /^\d{4}-(0[1-9]|1[0-2])$/.test(month || '') ? month : months[0]?.month, words = String(q || '').trim().slice(0, 80);
  const posts = words
    ? (await pool.query(`SELECT ${COLS} FROM posts p WHERE p.brand_id=ANY($1) AND strpos(lower(p.caption),lower($2))>0 ORDER BY p.posted_at DESC LIMIT 200`, [ids, words])).rows
    : at ? (await pool.query(`SELECT ${COLS} FROM posts p WHERE p.brand_id=ANY($1) AND p.posted_on>=$2::date AND p.posted_on<$2::date+INTERVAL '1 month' ORDER BY p.posted_at DESC LIMIT 1000`, [ids, `${at}-01`])).rows : [];
  res.json({ months, month: words ? null : at || null, posts, brands: seen.map(b => ({ id: b.id, name: b.name, industry: b.industry, color: b.color, picture: b.orion?.picture || null, ig: b.orion?.ig || null, posts: counts.find(c => c.brand_id === b.id)?.n || 0 })) });
}));
module.exports = router;
