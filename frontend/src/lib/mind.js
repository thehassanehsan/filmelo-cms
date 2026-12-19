import { artFor } from './art';
import { dueWords, isLate, isOpen } from '../components/TaskLine';

// A mind map is a tree: { id, name, note, color, face, to, kids }. Branches take the colour of the first step out.
const PAINT = ['#FF5A3C', '#2AA9FF', '#FFB800', '#8B5CFF', '#19B86F', '#FF4F9A', '#00AFA8', '#FF8A1F'];
const DONE = ['done', 'final'];
const order = { in_progress: 0, review: 1, revision: 1, todo: 2, draft: 2, done: 3, final: 3 };
const finished = (l) => l.filter(x => DONE.includes(x.status)).length;

const taskLeaf = (t, base, who) => ({ id: `t:${t.id}`, kind: 'leaf', name: t.title, status: t.status, late: isLate(t), note: [who && (t.assignee_name || 'Nobody yet'), isOpen(t) && dueWords(t)].filter(Boolean).join(' · '), to: `${base}/tasks?task=${t.id}` });
const leaves = (list, base, who) => [...list].sort((a, b) => order[a.status] - order[b.status]).map(t => taskLeaf(t, base, who));

const brandNode = (w, name, list, key) => {
  const b = w.brands.find(x => x.name === name) || { name }, open = list.filter(isOpen).length;
  return { id: `${key}/b:${name}`, kind: 'brand', name, brand: b, art: artFor(b), note: open ? `${open} open` : 'all finished', to: b.client_id && w.admin ? `${w.base}/work/${b.client_id}` : b.id ? `${w.base}/brands/${b.id}` : null, kids: leaves(list, w.base) };
};
const byBrand = (w, list, key) => [...new Set(list.map(t => t.client_name || 'Other work'))].map(n => brandNode(w, n, list.filter(t => (t.client_name || 'Other work') === n), key)).sort((a, b) => b.kids.filter(k => k.status !== 'done').length - a.kids.filter(k => k.status !== 'done').length);

export const personTree = (w, p) => ({ id: p.id, kind: 'root', name: p.name.split(' ')[0], initials: p.initials, kids: byBrand(w, p.list, p.id) });
export const teamTree = (w) => {
  const nobody = w.tasks.filter(t => !t.assigned_to && isOpen(t));
  return { id: 'team', kind: 'root', name: 'Filmelo', kids: [
    ...w.people.map(p => ({ id: p.id, kind: 'person', name: p.name, initials: p.initials, note: p.open.length ? `${p.open.length} open` : 'free right now', to: `${w.base}/crew/${p.id}`, kids: byBrand(w, p.list, p.id) })),
    ...(nobody.length ? [{ id: 'nobody', kind: 'person', name: 'Nobody yet', initials: '?', note: `${nobody.length} to hand out`, to: `${w.base}/crew?open=nobody`, kids: byBrand(w, nobody, 'nobody') }] : [])] };
};
const projects = (w, id) => {
  const loose = w.files.filter(f => f.client_id === id && !f.project_id), file = (f) => ({ id: `f:${f.id}`, kind: 'leaf', name: f.title, status: f.status, note: 'File', to: `${w.base}/deliverables` });
  return [...w.projects.filter(p => p.client_id === id).map(p => { const files = w.files.filter(f => f.project_id === p.id), all = [...p.list, ...files]; return { id: `p:${p.id}`, kind: 'project', name: p.title, note: all.length ? `${finished(all)} of ${all.length} finished` : 'nothing inside yet', done: all.length ? finished(all) / all.length : 0, to: `${w.base}/projects`, kids: [...leaves(p.list, w.base, true), ...files.map(file)] }; }),
    ...(loose.length ? [{ id: `l:${id}`, kind: 'project', name: 'Other files', note: `${loose.length}`, kids: loose.map(file) }] : [])];
};
export const clientTree = (w, c) => ({ id: c.id, kind: 'root', name: c.company_name, art: artFor(c), brand: w.brands.find(b => b.client_id === c.id) || { ...c, name: c.company_name }, kids: projects(w, c.id) });
export const clientsTree = (w) => ({ id: 'clients', kind: 'root', name: 'Filmelo', kids: w.clients.map(c => { const b = w.brands.find(x => x.client_id === c.id) || { ...c, name: c.company_name }, kids = projects(w, c.id), o = w.tasks.filter(t => t.client_name === c.company_name && isOpen(t)).length; return { id: `c:${c.id}`, kind: 'brand', name: c.company_name, brand: b, art: artFor(c), note: o ? `${o} open` : 'all finished', to: `${w.base}/work/${c.id}`, kids }; }) });

const SHOW = 6;
const opened = (n, open) => { // what is visible under a node right now
  if (n.kind !== 'root' && !open[n.id]) return [];
  const all = open[`${n.id}+`] || n.kids.length <= SHOW + 1 || n.kind === 'root';
  return all ? n.kids : [...n.kids.slice(0, SHOW), { id: `${n.id}+`, kind: 'more', name: `${n.kids.length - SHOW} more`, kids: [] }];
};
const TALL = { person: 88, brand: 82, project: 88, leaf: 62, more: 58 }, WIDE = { person: 262, brand: 276, project: 262, leaf: 276, more: 124 };

// Wide screens: branches grow to both sides of the middle
export const spread = (root, open) => {
  const nodes = [], lines = [];
  const tall = (n) => { n.sub = opened(n, open).map(k => ({ ...k })); const s = n.sub.reduce((h, k) => h + tall(k), 0); return n.h = Math.max(TALL[n.kind] || 0, s + (s && n.kind !== 'leaf' ? 14 : 0)); };
  const top = { ...root, sub: root.kids.map(k => ({ ...k })) }; top.sub.forEach(tall);
  const sides = [[], []], sum = [0, 0];
  top.sub.forEach((n, i) => { const s = sum[1] <= sum[0] ? 1 : 0; n.color = PAINT[i % PAINT.length]; sides[s].push(n); sum[s] += n.h; });
  let left = -100, right = 100;
  const put = (n, x, y, dir, depth, from) => {
    const w = WIDE[n.kind]; Object.assign(n, { x: x + dir * w / 2, y, w, dir, depth }); nodes.push(n); left = Math.min(left, n.x - w / 2); right = Math.max(right, n.x + w / 2);
    const bend = (from.x + x) / 2; lines.push({ id: n.id, depth, color: n.color, d: `M${from.x} ${from.y}C${bend} ${from.y} ${bend} ${y} ${x} ${y}` });
    let at = y - n.sub.reduce((h, k) => h + k.h, 0) / 2;
    for (const k of n.sub) { k.color = n.color; put(k, x + dir * (w + 78), at + k.h / 2, dir, depth + 1, { x: x + dir * (w - 6), y }); at += k.h; }
  };
  sides.forEach((list, s) => { let at = -sum[s] / 2; for (const n of list) { put(n, (s ? 1 : -1) * 190, at + n.h / 2, s ? 1 : -1, 1, { x: 0, y: 0 }); at += n.h; } });
  return { nodes, lines, bounds: { w: right - left + 40, cx: (left + right) / 2, h: Math.max(...sum, 260) + 40 } };
};

// Phones and narrow columns: one trunk down the side, read by scrolling
export const trail = (root, open) => {
  const nodes = [], lines = []; let y = 104; const STEP = 30;
  const walk = (n, depth, from) => {
    const h = n.kind === 'leaf' ? 58 : n.kind === 'more' ? 52 : 72, x = 26 + (depth - 1) * STEP, mid = y + h / 2;
    nodes.push({ ...n, x, y: mid, depth }); lines.push({ id: n.id, depth, color: n.color, d: `M${from.x} ${from.y}V${mid - 18}Q${from.x} ${mid} ${from.x + 14} ${mid}H${x + 6}` });
    y += h + (n.kind === 'leaf' ? 4 : 9);
    for (const k of opened(n, open)) walk({ ...k, color: n.color }, depth + 1, { x: x + 14, y: mid + h / 2 - 8 });
  };
  root.kids.forEach((n, i) => walk({ ...n, color: PAINT[i % PAINT.length] }, 1, { x: 12, y: 84 }));
  return { nodes, lines: lines.reverse(), h: y + 8 };
};
