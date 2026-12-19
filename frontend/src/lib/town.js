import { artFor } from './art';

// The team as a town seen from above: every brand is a building, HQ sits in the middle,
// and people stand on the street outside the brand that needs them most.
export const CW = 300, CH = 270, LW = 216, LH = 168;
export const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const PAINT = ['#FF5A3C', '#2AA9FF', '#FFC21A', '#8B5CFF', '#19C37D', '#FF5FA8', '#00B8B0', '#FF8A1F'];
// Dark or missing brand colours would disappear on a map, so those get a bright one
const dull = (c) => { const n = parseInt(String(c).slice(1), 16); return Number.isNaN(n) || (n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11 < 95; };
export const paint = (b) => /^#[0-9a-f]{6}$/i.test(b.color || '') && !dull(b.color) ? b.color : PAINT[hash(b.name) % PAINT.length];

export const buildTown = (w, narrow) => {
  const brands = new Map();
  const add = (name, b) => brands.has(name) || brands.set(name, { id: `b:${name}`, kind: 'brand', name, brand: b, people: new Set(), open: 0 });
  for (const b of w.admin ? w.brands : []) add(b.name, b);
  for (const t of w.tasks) if (t.client_name) { add(t.client_name, w.brands.find(b => b.name === t.client_name) || { name: t.client_name, color: t.client_color }); if (t.status !== 'done') brands.get(t.client_name).open++; }
  const lots = [...brands.values()].sort((a, b) => b.open - a.open || a.name.localeCompare(b.name));
  for (const b of lots) Object.assign(b, { color: paint(b.brand), art: artFor(b.brand), clientId: b.brand.client_id, brandId: b.brand.id });
  const people = w.people.map(p => { const on = new Map(); for (const t of p.list) if (t.client_name) { on.set(`b:${t.client_name}`, (on.get(`b:${t.client_name}`) || 0) + (t.status === 'done' ? .01 : 1)); brands.get(t.client_name)?.people.add(p.id); } return { ...p, kind: 'person', on }; });

  // Streets: a grid, busiest brands closest to HQ
  const n = lots.length + 1, cols = Math.max(2, narrow ? Math.round(Math.sqrt(n * .62)) : Math.ceil(Math.sqrt(n * 1.45))), rows = Math.ceil(n / cols);
  const cells = []; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cells.push({ r, c, x: (c - (cols - 1) / 2) * CW, y: (r - (rows - 1) / 2) * CH });
  const near = [...cells].sort((a, b) => Math.hypot(a.x, a.y * 1.2) - Math.hypot(b.x, b.y * 1.2) || a.r - b.r || a.c - b.c);
  const hq = { id: 'hq', kind: 'hq', ...near[0] };
  lots.forEach((b, i) => Object.assign(b, near[i + 1]));
  const pos = new Map([[hq.id, hq], ...lots.map(b => [b.id, b])]), standing = new Map();
  for (const p of people) { const top = [...p.on].sort((a, b) => b[1] - a[1])[0]?.[0], at = pos.get(top) ? top : 'hq'; p.home = at; standing.set(at, [...(standing.get(at) || []), p]); }
  for (const [id, list] of standing) { const l = pos.get(id); // the first few on the street below, the rest on the street above
    [list.slice(0, narrow ? 3 : 4), list.slice(narrow ? 3 : 4)].forEach((row, up) => { const gap = Math.min(94, 290 / row.length); row.forEach((p, i) => { p.x = l.x + (i - (row.length - 1) / 2) * gap; p.road = l.y + (up ? -CH / 2 : CH / 2); p.y = p.road - 13; }); }); }
  for (const p of people) pos.set(p.id, p);
  const bare = near.slice(lots.length + 1), edge = [];
  for (let r = -2; r < rows + 2; r++) for (let c = -2; c < cols + 2; c++) if (r < 0 || c < 0 || r >= rows || c >= cols) edge.push({ r, c, x: (c - (cols - 1) / 2) * CW, y: (r - (rows - 1) / 2) * CH });
  return { lots, people, hq, pos, filler: [...bare, ...edge], cols, rows, bounds: { w: cols * CW + 30, h: rows * CH + 40, cy: 14 } };
};

// Along the streets, never across a roof
export const route = (p, b) => {
  const from = { x: p.x, y: p.road }, y = b.y + CH / 2, vx = b.x + (p.x <= b.x ? -CW / 2 : CW / 2);
  return Math.abs(from.y - y) < 2 ? `M${from.x} ${from.y}H${b.x}V${b.y + LH / 2}` : `M${from.x} ${from.y}H${vx}V${y}H${b.x}V${b.y + LH / 2}`;
};
