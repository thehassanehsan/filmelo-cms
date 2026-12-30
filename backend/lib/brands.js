// Brands: one list made from Filmelo's clients and what ORION knows about them
const { pool } = require('../db/schema');
const { fail } = require('./http');
const { current, mine, visible, privateFlag } = require('./access');

// Every client is a brand
const addMissing = () => pool.query(require('./brandsql'));

const rows = async (user, where = 'TRUE', params = []) => {
  return (await pool.query(`SELECT b.id,b.client_id,b.orion_key,b.posting_days,b.orion,b.own,b.orion_at,b.is_active,b.is_hidden,b.created_at::date AS since,${user.role === 'admin' ? `(SELECT json_agg(json_build_object('month',a.month,'spent',a.spent::float,'budget',a.budget::float) ORDER BY a.month DESC) FROM ad_months a WHERE a.brand_id=b.id) AS ad_months,` : ''}
      COALESCE(c.company_name,b.name) AS name, c.industry, c.color, c.status AS client_status${privateFlag(user, 'b', 'c')}
    FROM brands b LEFT JOIN clients c ON c.id=b.client_id
    WHERE (b.client_id IS NOT NULL OR b.orion_key IS NOT NULL) AND ${visible(user, 'b', 'c')} AND ${current(user, 'c')} AND ${mine(user, 'b.client_id')} AND ${where} ORDER BY lower(COALESCE(c.company_name,b.name))`, params)).rows;
};
const one = async (user, id) => (await rows(user, 'b.id=$1', [id]))[0] || fail(404, 'Brand not found');

// What each person may receive: ad money for admins, ORION's own notes for the super admin
const shape = (user, b, full = false) => {
  const own = b.own || {}, o = { ...(b.orion || {}), ...(own.website ? { site: own.website } : {}), ...(own.deliver ? { deliver: own.deliver } : {}) }, admin = user.role === 'admin';
  if (o.ads && own.budget) o.ads = { ...o.ads, budget: own.budget };
  if (own.flag_off && own.flag_off === o.flag) o.flag = '';
  return {
    id: b.id, name: b.name, client_id: b.client_id, industry: b.industry, color: b.color, website: o.site || null,
    posting_days: b.posting_days, active: b.is_active && b.client_status !== 'inactive', linked: !!b.orion_key, orion_at: b.orion_at,
    ig: o.ig || null, followers: o.followers || null, picture: o.picture || null, deliver: o.deliver || null, project: o.project || null, posted: o.posted || null,
    last_post: o.posts?.[0]?.at || null,
    ...(admin ? { ads: o.ads ? { ...o.ads, months: b.ad_months || [] } : null, note: own.note || null } : {}),
    ...(user.sees_private ? { note: own.note || o.note || null, flag: o.flag || null, is_hidden: b.is_hidden, is_private: b.is_private } : {}),
    ...(full ? { cards: o.cards || [], posts: o.posts || [] } : {}),
  };
};

// The same brand is often written differently ("Tabaq" and "Tabaq Restaurant")
const words = (s) => String(s || '').toLowerCase().replace(/['’]/g, '').split(/[^a-z0-9]+/).filter(w => w && !['the', 'and', 'of', 'llc', 'inc'].includes(w));
const matchClient = (name, clients) => {
  const a = words(name), joined = a.join('');
  const same = clients.filter(c => words(c.name).join('') === joined);
  if (same.length === 1) return same[0];
  const near = clients.filter(c => { const b = words(c.name); if (!a.length || !b.length) return false; const [s, l] = a.length <= b.length ? [a, b] : [b, a]; return s.join('').length >= 4 && (s.every(w => l.includes(w)) || l.join('').startsWith(s.join(''))); });
  return near.length === 1 ? near[0] : null; // two candidates: leave it for a person to choose
};

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const daysFrom = (text) => { const s = String(text || '').toLowerCase(); if (/daily|every ?day/.test(s)) return [0, 1, 2, 3, 4, 5, 6]; return WEEK.flatMap((d, i) => s.includes(d) ? [i] : []); };

module.exports = { rows, one, shape, matchClient, daysFrom, addMissing };
