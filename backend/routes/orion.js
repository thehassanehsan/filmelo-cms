// ORION sends a copy of its brand data here every 10 minutes. Filmelo never holds a key to ORION.
// A new sender waits until the super admin approves its fingerprint; until then nothing it sends is kept.
const router = require('express').Router();
const { pool } = require('../db/schema');
const { auth, requireSuper } = require('../middleware/auth');
const { fail, route } = require('../lib/http');
const { getSetting, setSetting, dropSetting } = require('../lib/settings');
const { matchClient, daysFrom, addMissing } = require('../lib/brands');
const { syncBrand, takeOver } = require('../lib/orionsync');
const { syncBoard } = require('../lib/cards');
const { sha } = require('../lib/super');

// Cutting a caption can split an emoji in two, and the database refuses half an emoji (or a zero byte), so those are dropped
const whole = (s) => s.replace(/\u0000/g, '').replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, '');
const text = (v, n) => typeof v === 'string' || typeof v === 'number' ? whole(String(v).slice(0, n)) : '';
const web = (v) => /^https?:\/\//i.test(v || '') ? whole(String(v).slice(0, 900)) : '';
const num = (v) => Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : null;
const list = (v, n) => Array.isArray(v) ? v.slice(0, n) : [];
const day = (v) => v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null;
const items = (v) => list(v, 40).filter(i => i?.name).map(i => ({ name: text(i.name, 200), status: text(i.status, 12), posted: i.posted === true }));
const card = (c) => ({ planned: Math.min(60, Math.max(0, Math.round(num(c.planned) || 0))) || null, id: text(c.id, 40), name: text(c.name, 200), url: web(c.url).slice(0, 300), due: day(c.due), done: c.done === true, updated: day(c.updated), comments: num(c.comments) || 0, labels: list(c.labels, 8).map(l => text(l, 40)), colors: list(c.colors, 8).map(l => text(l, 20)), cover: text(c.cover, 20) || null, checklist: c.checklist ? { done: num(c.checklist.done) || 0, total: num(c.checklist.total) || 0 } : null, ...(c.items ? { items: items(c.items) } : {}) });
const MONTH = /^20\d\d-(0[1-9]|1[0-2])$/;
// Finished months come from Ads Manager itself; the running month is written down as it goes, with the budget it had
const adMonths = async (db, id, ads, history) => {
  for (const h of list(history, 40)) if (MONTH.test(h?.month || '') && h.month !== ads?.month && num(h.spent) > 0) await db.query('INSERT INTO ad_months (brand_id,month,spent) VALUES ($1,$2,$3) ON CONFLICT (brand_id,month) DO UPDATE SET spent=$3,updated_at=NOW() WHERE ad_months.spent<>$3', [id, h.month, h.spent]);
  const m = ads?.month || (ads?.verifiedAt ? new Date(Date.parse(ads.verifiedAt) + 5 * 36e5).toISOString().slice(0, 7) : null);
  if (m && ads.spentMonth > 0) await db.query(`INSERT INTO ad_months (brand_id,month,spent,budget) SELECT $1,$2,$3,COALESCE((own->>'budget')::numeric,$4) FROM brands WHERE id=$1 ON CONFLICT (brand_id,month) DO UPDATE SET spent=$3,budget=COALESCE(EXCLUDED.budget,ad_months.budget),updated_at=NOW()`, [id, m, ads.spentMonth, ads.budget > 0 ? ads.budget : null]);
};
// keep only the fields Filmelo shows
const tidy = (b) => ({
  trello: text(b.trello, 80), ig: text(b.ig, 80).replace(/[^\w.]/g, ''), posting: text(b.posting, 60), deliver: text(b.deliver, 160), note: text(b.note, 400), flag: text(b.flag, 300), site: web(b.site), followers: num(b.followers), picture: web(b.picture),
  project: b.project ? { name: text(b.project.name, 120), url: web(b.project.url), done: num(b.project.done) || 0, total: num(b.project.total) || 0, updated: day(b.project.updated), items: items(b.project.items) } : null,
  cards: list(b.cards, 40).map(card),
  posted: b.posted ? { total: num(b.posted.total) || 0, reels: num(b.posted.reels) || 0, images: num(b.posted.images) || 0, carousels: num(b.posted.carousels) || 0, views: num(b.posted.views) || 0, follows: num(b.posted.follows) || 0, at: day(b.posted.at) } : null,
  posts: list(b.posts, 40).map(p => ({ id: text(p.id, 120), at: day(p.at), type: text(p.type, 20), caption: text(p.caption, 240), url: web(p.url), picture: web(p.picture), views: num(p.views) || 0, likes: num(p.likes) || 0 })).filter(p => p.at),
  ads: b.ads ? { budget: num(b.ads.budget), spentMonth: num(b.ads.spentMonth) || 0, spentYesterday: num(b.ads.spentYesterday) || 0, active: list(b.ads.active, 20).map(a => text(a, 160)), verifiedAt: day(b.ads.verifiedAt), month: MONTH.test(b.ads.month || '') ? b.ads.month : null } : null,
});

const linked = async (req) => {
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  if (!/^[0-9a-f]{64}$/.test(token)) fail(401, 'Not connected');
  const print = sha(token), link = await getSetting('orion_link');
  if (link?.fingerprint !== print) {
    const waiting = await getSetting('orion_pending');
    if (waiting?.fingerprint !== print) await setSetting('orion_pending', { fingerprint: print, at: new Date().toISOString() });
    fail(403, 'Waiting for the super admin to approve ORION in Filmelo');
  }
  return link;
};

router.post('/feed', route(async (req, res) => {
  const link = await linked(req);
  const feed = list(req.body.brands, 60).filter(b => /^[\w-]{1,60}$/.test(b?.key || '') && text(b.name, 200).trim());
  await addMissing();
  const db = await pool.connect();
  try {
    await db.query('BEGIN'); await db.query('SELECT pg_advisory_xact_lock(4202)');
    for (const b of feed) {
      const data = tidy(b), name = text(b.name, 200).trim(), days = daysFrom(b.posting);
      const old = (await db.query('SELECT id,orion FROM brands WHERE orion_key=$1', [b.key])).rows[0];
      if (!old || (old.orion?.ig || '') !== data.ig) await db.query(`DELETE FROM app_settings WHERE key='orion_posts_at'`); // a new account: ask for its older posts too
      if (old) {
        // posting days changed here stay, unless they are changed in ORION afterwards
        const moved = days.length && old.orion?.posting !== data.posting;
        await db.query(`UPDATE brands SET orion=$1,orion_at=NOW(),name=CASE WHEN client_id IS NULL THEN $2 ELSE name END${moved ? ',posting_days=$4' : ''} WHERE id=$3`, [JSON.stringify(data), name, old.id, ...(moved ? [days] : [])]);
        await adMonths(db, old.id, data.ads, b.ads?.history);
        await syncBrand(db, (await db.query('SELECT id,client_id,is_hidden FROM brands WHERE id=$1', [old.id])).rows[0], name, data);
        continue;
      }
      const free = (await db.query('SELECT b.id, c.company_name AS name FROM brands b JOIN clients c ON c.id=b.client_id WHERE b.orion_key IS NULL')).rows;
      const same = matchClient(name, free), pd = days.length ? days : [2, 5];
      let id = same?.id;
      if (same) await db.query('UPDATE brands SET orion_key=$1,orion=$2,orion_at=NOW(),posting_days=$3 WHERE id=$4', [b.key, JSON.stringify(data), pd, same.id]);
      // a brand with no list on the team's Trello board isn't team work, so it starts private
      else id = (await db.query('INSERT INTO brands (name,orion_key,orion,orion_at,posting_days,is_hidden) VALUES ($1,$2,$3,NOW(),$4,$5) RETURNING id', [name, b.key, JSON.stringify(data), pd, !text(b.trello, 80)])).rows[0].id;
      await syncBrand(db, (await db.query('SELECT id,client_id,is_hidden FROM brands WHERE id=$1', [id])).rows[0], name, data);
    }
    if (feed.length && !(await db.query(`SELECT 1 FROM app_settings WHERE key='orion_replaced'`)).rowCount) await db.query(`INSERT INTO app_settings (key,value) VALUES ('orion_replaced',$1)`, [JSON.stringify(await takeOver(db))]);
    if (Array.isArray(req.body.board)) { const board = list(req.body.board, 40).map(l => ({ name: text(l?.name, 120), cards: list(l?.cards, 80).map(card) })); await syncBoard(db, board); await db.query(`INSERT INTO app_settings (key,value) VALUES ('orion_board',$1) ON CONFLICT (key) DO UPDATE SET value=$1,updated_at=NOW()`, [JSON.stringify(board)]); }
    await db.query('COMMIT');
  } catch (e) { await db.query('ROLLBACK').catch(() => {}); throw e; } finally { db.release(); }
  await setSetting('orion_link', { ...link, last: new Date().toISOString(), brands: feed.length, trelloAt: day(req.body.trelloAt), metaAt: day(req.body.metaAt) });
  res.json({ ok: true, brands: feed.length });
}));

// The posted library. ORION asks how far Filmelo has got, then sends what is new or has changed since.
// A post is never removed here, so the history stays even when ORION or Instagram lets go of it.
const STATS = ['views', 'reach', 'likes', 'shares', 'saves', 'follows', 'comments'];
router.get('/posts', (req, res, next) => /^Bearer [0-9a-f]{64}$/.test(req.headers.authorization || '') ? route(async () => { await linked(req); res.json({ since: await getSetting('orion_posts_at') }); })(req, res, next) : next());
router.post('/posts', route(async (req, res) => {
  await linked(req);
  const brands = new Map((await pool.query(`SELECT id,lower(orion->>'ig') AS ig FROM brands WHERE orion_key IS NOT NULL AND COALESCE(orion->>'ig','')<>''`)).rows.map(b => [b.ig, b.id]));
  let kept = 0, upTo = await getSetting('orion_posts_at');
  for (const p of list(req.body.posts, 400)) {
    const brand = brands.get(text(p?.account, 80).toLowerCase()), at = day(p?.posted_at), id = text(p?.id, 160), seen = day(p?.fetched_at);
    if (brand && at && id) {
      const stats = Object.fromEntries(STATS.map(k => [k, num(p.stats?.[k])]).filter(([, v]) => v != null));
      await pool.query(`INSERT INTO posts (brand_id,orion_id,posted_on,posted_at,platform,type,caption,url,picture,stats) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
        ON CONFLICT (brand_id,orion_id) DO UPDATE SET posted_on=$3,posted_at=$4,type=$6,caption=CASE WHEN length($7::text)>=length(posts.caption) OR left(posts.caption,40)<>left($7::text,40) THEN $7::text ELSE posts.caption END,url=COALESCE($8,posts.url),picture=COALESCE($9,posts.picture),stats=posts.stats||$10::jsonb,updated_at=NOW()`,
      [brand, id, new Date(Date.parse(at) + 5 * 36e5).toISOString().slice(0, 10), at, text(p.platform, 20) || 'instagram', text(p.type, 20) || 'Post', text(p.caption, 2200), web(p.url) || null, web(p.picture) || null, JSON.stringify(stats)]);
      kept++;
    }
    if (seen && (!upTo || seen > upTo)) upTo = seen;
  }
  // a video linked to a day before its post was read: when that day has exactly one of each, they are the same
  if (kept) await pool.query(`WITH v AS (SELECT t.id,b.id AS brand,t.posted_on AS d,COUNT(*) OVER (PARTITION BY b.id,t.posted_on) AS n FROM tasks t JOIN projects p ON p.id=t.project_id JOIN brands b ON b.client_id=p.client_id WHERE t.post_id IS NULL AND t.posted_on IS NOT NULL AND t.status='done' AND t.posted_at IS NOT NULL),
    q AS (SELECT p.id,p.brand_id AS brand,p.posted_on AS d,COUNT(*) OVER (PARTITION BY p.brand_id,p.posted_on) AS n FROM posts p WHERE NOT EXISTS (SELECT 1 FROM tasks t WHERE t.post_id=p.id))
    UPDATE tasks SET post_id=q.id FROM v JOIN q ON q.brand=v.brand AND q.d=v.d WHERE tasks.id=v.id AND v.n=1 AND q.n=1`);
  if (upTo) await setSetting('orion_posts_at', upTo);
  res.json({ ok: true, posts: kept });
}));

router.use(auth, requireSuper);
const state = async () => { const [link, pending] = [await getSetting('orion_link'), await getSetting('orion_pending')]; return { link, pending: pending ? { ...pending, code: pending.fingerprint.slice(0, 8) } : null }; };
router.get('/link', route(async (req, res) => res.json(await state())));
router.post('/link', route(async (req, res) => {
  const p = await getSetting('orion_pending');
  if (!p || p.fingerprint !== req.body.fingerprint) fail(409, 'That request has changed. Please look again.');
  await setSetting('orion_link', { fingerprint: p.fingerprint, approved: new Date().toISOString() }); await dropSetting('orion_pending');
  res.json(await state());
}));
router.delete('/link', route(async (req, res) => { await dropSetting('orion_link'); await dropSetting('orion_pending'); res.json(await state()); }));
module.exports = router;
