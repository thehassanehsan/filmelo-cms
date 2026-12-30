// How each brand's month is going, and which posts are coming up without a video
const { pool } = require('../db/schema');
const { current, hiddenNames, visible } = require('./access');
const { rows } = require('./brands');

const { footage } = require('./stages');
const { NAMES, monthFor } = require('./months');
const lahore = () => new Date(Date.now() + 5 * 36e5).toISOString().slice(0, 10); // the team's day

// Only this month's project counts. A brand whose Trello list has no card for this month says so, instead of showing last month's as if it were this one.
const progress = async (user, brands) => {
  const list = (brands || await rows(user)).filter(b => b.client_id), day = lahore(), month = Number(day.slice(5, 7)) - 1, first = `${day.slice(0, 7)}-01`, far = new Date(Date.parse(`${day}T00:00:00Z`) - 45 * 864e5).toISOString().slice(0, 10);
  if (!list.length) return [];
  const [projects, posts, slots] = await Promise.all([
    pool.query(`SELECT p.id,p.client_id,p.title,p.orion_title,p.status,p.due_date,p.created_at,p.orion_planned,(SELECT k.id FROM cards k WHERE k.project_id=p.id) AS card_id FROM projects p JOIN clients c ON c.id=p.client_id WHERE p.client_id=ANY($1) AND ${visible(user, 'p', 'c')} AND ${current(user, 'p')}`, [list.map(b => b.client_id)]).then(r => r.rows),
    pool.query(`SELECT brand_id,COUNT(*) FILTER (WHERE posted_on>=$1)::int AS n,COUNT(*) FILTER (WHERE posted_on>=$1 AND (type ILIKE 'reel%' OR type ILIKE 'video%'))::int AS videos,MAX(posted_on)::text AS last FROM posts WHERE brand_id=ANY($2) GROUP BY brand_id`, [first, list.map(b => b.id)]).then(r => r.rows),
    pool.query(`SELECT s.brand_id,COUNT(*)::int AS n,COUNT(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM posts p WHERE p.brand_id=s.brand_id AND p.posted_on=s.post_date))::int AS extra FROM posting s WHERE s.post_date>=$1 AND s.checks->'live'->>'done'='true' AND s.brand_id=ANY($2) GROUP BY s.brand_id`, [first, list.map(b => b.id)]).then(r => r.rows),
  ]);
  const chosen = new Map(list.map(b => {
    const own = projects.filter(p => p.client_id === b.client_id), named = own.filter(p => monthFor(p) === month && !(p.due_date && String(p.due_date) < far)), plain = own.filter(p => monthFor(p) < 0 && p.status === 'active');
    return [b.id, { p: (named.length ? named : plain).sort((x, y) => String(y.due_date || '').localeCompare(String(x.due_date || '')) || y.created_at - x.created_at)[0], named: !!named.length }];
  }));
  const ids = [...chosen.values()].map(c => c.p?.id).filter(Boolean);
  const tasks = ids.length ? (await pool.query(`SELECT id,project_id,title,status,assigned_to IS NULL AS nobody,orion_last,kind,posted_at IS NOT NULL AS posted,posted_on,${footage('tasks')} AS footage FROM tasks WHERE project_id=ANY($1) ORDER BY orion_pos NULLS LAST,created_at`, [ids])).rows : [];
  const line = (t) => ({ id: t.id, title: t.title, status: t.status, footage: t.footage, posted: t.status === 'done' && t.posted, on: t.status === 'done' && t.posted ? t.posted_on : null });
  return list.map(b => {
    const { p, named } = chosen.get(b.id), every = p ? tasks.filter(t => t.project_id === p.id) : [], own = every.filter(t => t.kind !== 'static'), stat = every.filter(t => t.kind === 'static'), n = (s) => own.filter(t => t.status === s).length, done = n('done');
    // this month's project is measured against what Instagram shows went out this month, plus days someone ticked as live that Instagram hasn't told us about
    const out = posts.find(x => x.brand_id === b.id), tick = slots.find(x => x.brand_id === b.id), videos = b.orion_key ? (out?.videos || 0) + (tick?.extra || 0) : tick?.n || 0;
    const posted = Math.min(done, Math.max(own.filter(t => t.status === 'done' && t.posted).length, named ? videos : 0)); // never more than the list itself says is finished
    return { brand_id: b.id, active: b.is_active && b.client_status !== 'inactive', project: p ? { id: p.id, title: p.title, card_id: p.card_id } : null, month: NAMES[month],
      total: own.length, planned: Math.max(own.length, p?.orion_planned || 0), edited: done, posted, todo: n('todo'), review: n('review'), doing: n('in_progress'), nobody: own.filter(t => t.status !== 'done' && t.nobody).length,
      list: own.map(line), statics: stat.map(line), posts: out?.n || 0, videos: out?.videos || 0, last: out?.last || null, spare: done - posted };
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
