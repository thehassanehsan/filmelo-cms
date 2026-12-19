// How each brand's month is going, and which posts are coming up without a video
const { pool } = require('../db/schema');
const { current, hiddenNames, visible } = require('./access');
const { rows } = require('./brands');

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const lahore = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10); // the team's day

const progress = async (user, brands) => {
  const list = (brands || await rows(user)).filter(b => b.client_id), day = lahore(), month = MONTHS[Number(day.slice(5, 7)) - 1], first = `${day.slice(0, 7)}-01`;
  if (!list.length) return [];
  const [projects, posts, slots] = await Promise.all([
    pool.query(`SELECT p.id,p.client_id,p.title,p.status,p.due_date,p.created_at,(SELECT k.id FROM cards k WHERE k.project_id=p.id) AS card_id,COUNT(t.id)::int AS total,
        COUNT(t.id) FILTER (WHERE t.status='done')::int AS done,COUNT(t.id) FILTER (WHERE t.status='review')::int AS review,COUNT(t.id) FILTER (WHERE t.status='in_progress')::int AS doing,COUNT(t.id) FILTER (WHERE t.orion_last='POSTED')::int AS posted,COUNT(t.id) FILTER (WHERE t.status<>'done' AND t.assigned_to IS NULL)::int AS nobody
      FROM projects p JOIN clients c ON c.id=p.client_id JOIN tasks t ON t.project_id=p.id WHERE p.client_id=ANY($1) AND ${visible(user, 'p', 'c')} AND ${current(user, 'p')} GROUP BY p.id`, [list.map(b => b.client_id)]).then(r => r.rows),
    pool.query(`SELECT brand_id,COUNT(*) FILTER (WHERE posted_on>=$1)::int AS n,COUNT(*) FILTER (WHERE posted_on>=$1 AND (type ILIKE 'reel%' OR type ILIKE 'video%'))::int AS videos,MAX(posted_on)::text AS last FROM posts WHERE brand_id=ANY($2) GROUP BY brand_id`, [first, list.map(b => b.id)]).then(r => r.rows),
    pool.query(`SELECT brand_id,COUNT(*)::int AS n FROM posting WHERE post_date>=$1 AND checks->'live'->>'done'='true' AND brand_id=ANY($2) GROUP BY brand_id`, [first, list.map(b => b.id)]).then(r => r.rows),
  ]);
  return list.map(b => {
    const own = projects.filter(p => p.client_id === b.client_id), named = own.filter(p => p.title.toLowerCase().includes(month));
    const p = (named.length ? named : own.filter(x => x.status === 'active')).sort((x, y) => String(y.due_date || '').localeCompare(String(x.due_date || '')) || y.created_at - x.created_at)[0];
    // this month's project is measured against what Instagram shows went out this month; an older one only against itself
    const out = posts.find(x => x.brand_id === b.id), videos = b.orion_key ? out?.videos || 0 : slots.find(x => x.brand_id === b.id)?.n || 0;
    const posted = p ? Math.min(p.done, Math.max(p.posted, named.length ? videos : 0)) : 0; // never more than the list itself says is finished
    return { brand_id: b.id, active: b.is_active && b.client_status !== 'inactive', project: p ? { id: p.id, title: p.title, card_id: p.card_id } : null,
      total: p?.total || 0, edited: p?.done || 0, posted, review: p?.review || 0, doing: p?.doing || 0, nobody: p?.nobody || 0, posts: out?.n || 0, videos: out?.videos || 0, last: out?.last || null, spare: p ? Math.max(0, p.done - posted) : 0 };
  });
};

// Each brand's next post within three days that hasn't gone out, and whether a video is ready for it.
// Somebody's own answer counts; otherwise a finished video that hasn't been posted yet means ready.
const coming = async (user) => {
  const { build } = require('../routes/posting'), brands = (await rows(user)).filter(b => b.is_active && b.client_status !== 'inactive');
  const day = lahore(), dates = [0, 1, 2, 3].map(n => new Date(Date.parse(`${day}T00:00:00Z`) + n * 864e5).toISOString().slice(0, 10));
  const [saved, how, veiled] = await Promise.all([pool.query('SELECT * FROM posting WHERE post_date BETWEEN $1 AND $2', [dates[0], dates[3]]).then(r => r.rows), progress(user, brands), hiddenNames(user)]);
  return brands.flatMap(b => {
    for (const [i, date] of dates.entries()) {
      const s = build(b, date, saved.find(r => r.brand_id === b.id && r.post_date === date), veiled);
      if (!s || !s.planned || s.status === 'skipped' || s.checks.live?.done) continue;
      const h = how.find(x => x.brand_id === b.id), spare = h?.spare || 0, said = s.checks.ready;
      return [{ brand_id: b.id, date, days: i, ready: said ? !!said.done : spare > 0, said: !!said, by: said?.by || null, title: s.title, spare }];
    }
    return [];
  }).sort((a, b) => a.days - b.days || a.ready - b.ready);
};
module.exports = { progress, coming };
