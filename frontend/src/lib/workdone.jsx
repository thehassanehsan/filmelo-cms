import { DocFile, File as FileIcon, ImageFile, MusicNotes, SheetFile, VideoFile } from './icons';

// Work done: what was made for a client. Files live on Google Drive and play or open right here.
export const AREAS = { Strategy: '#FFC400', Website: '#37C5FF', 'Search and articles': '#2BD17E', 'Social and design': '#F76DB3', Videos: '#8B5CFF', 'Ads and tracking': '#FF6A45', Other: '#8A94A6' };
export const areaColor = (a) => AREAS[a] || AREAS.Other;
const ORDER = Object.keys(AREAS);
export const areasOf = (topics) => [...new Set(topics.map(t => t.area))].sort((a, b) => (ORDER.indexOf(a) + 99) % 99 - (ORDER.indexOf(b) + 99) % 99);

export const TYPES = { doc: ['Document', DocFile, 'docs'], text: ['Document', DocFile, 'docs'], pdf: ['PDF', DocFile, 'docs'], sheet: ['Spreadsheet', SheetFile, 'docs'], slides: ['Presentation', DocFile, 'docs'], video: ['Video', VideoFile, 'videos'], image: ['Design', ImageFile, 'designs'], audio: ['Audio', MusicNotes, 'other'], other: ['File', FileIcon, 'other'] };
export const typeOf = (f) => TYPES[f.kind] || TYPES.other;
export const thumb = (f) => `https://drive.google.com/thumbnail?id=${f.drive_id}&sz=w640`;
export const preview = (f) => `https://drive.google.com/file/d/${f.drive_id}/preview`;
export const onDrive = (f) => `https://drive.google.com/file/d/${f.drive_id}/view`;
export const megabytes = (n) => !n ? '' : n < 1e6 ? `${Math.max(1, Math.round(n / 1e3))} KB` : `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0)} MB`;

// "Brand_November_Content_Pack_v7.docx" reads as "November content pack", version 7
export const named = (f, client = '') => {
  let s = f.title.replace(/\.[a-z0-9]{2,5}$/i, '').replace(/[_]+/g, ' '), shape = /9\s?x\s?16/i.test(s) ? 'tall' : /16\s?x\s?(9|10)/i.test(s) ? 'wide' : /\b1\s?x\s?1\b/i.test(s) ? 'square' : /\b4\s?x\s?5\b/i.test(s) ? 'portrait' : '';
  const first = client.split(/\s+/)[0]; if (first.length > 2) s = s.replace(new RegExp(`^(claude )?${first.replace(/[^\w]/g, '')}[ -]+`, 'i'), '');
  s = s.replace(/\b(9|16|1|4)\s?x\s?(16|10|9|1|5)\b/gi, ' ').replace(/-/g, ' ');
  const cut = /\b(with sound|silent)\b/i.exec(s)?.[1]?.toLowerCase(); s = s.replace(/\b(with sound|silent)\b/ig, ' ');
  const v = s.match(/\bv(\d+(?:\.\d+)*)\b/i), b = !v && s.match(/^(\d+\.\d+\.\d+)\s/); s = s.replace(/\bv\d+(?:\.\d+)*\b/i, ' ').replace(/^(\d+\.\d+\.\d+|0?\d)\s+(?=\S)/, '').replace(/\s+/g, ' ').trim() || f.title;
  return { name: s[0].toUpperCase() + s.slice(1), version: v ? Number(v[1]) : 0, build: b?.[1], shape, cut: cut ? cut[0].toUpperCase() + cut.slice(1) : '' };
};
// Drafts of the same document sit behind the newest one
export const stacked = (files, client) => {
  const out = new Map();
  for (const f of files) { const n = named(f, client), type = typeOf(f)[2], key = type === 'docs' || type === 'videos' ? `${type}${n.name.toLowerCase()}${n.shape}` : f.id, x = { ...f, ...n }; if (out.has(key)) out.get(key).push(x); else out.set(key, [x]); }
  return [...out.values()].map(l => { l.sort((a, b) => b.version - a.version || (b.cut === 'With sound') - (a.cut === 'With sound')); return { ...l[0], drafts: l.slice(1) }; });
};
export const tally = (topics, client) => {
  const all = topics.flatMap(t => stacked(t.files.filter(f => f.shown !== false), client)), n = { docs: 0, videos: 0, designs: 0, other: 0, drafts: 0 };
  const seen = new Set(); for (const f of all) { const k = typeOf(f)[2], key = `${k}:${f.title}`; if (seen.has(key)) continue; seen.add(key); n[k]++; if (k === 'docs') n.drafts += f.drafts.length; } return { ...n, topics: topics.length };
};
export const prettyDate = (d, o = { day: 'numeric', month: 'short' }) => new Date(`${d}T12:00:00`).toLocaleDateString('en-GB', o);

export const workTree = (client, topics, art, onPick) => ({ id: client.id, kind: 'root', name: client.name, art, kids: areasOf(topics).map(a => {
  const l = topics.filter(t => t.area === a);
  return { id: `a:${a}`, kind: 'project', name: a, note: `${l.length} ${l.length === 1 ? 'piece' : 'pieces'} of work`, color: areaColor(a), kids: l.map(t => { const n = tally([t], client.name), c = n.docs + n.videos + n.designs; return { id: t.id, kind: 'leaf', status: t.shown === false ? 'todo' : 'done', name: t.title, note: [prettyDate(t.day), c ? `${c} ${c === 1 ? 'file' : 'files'}` : 'Plan and advice', t.shown === false && 'Hidden'].filter(Boolean).join(' · '), pick: () => onPick(t.id) }; }) };
}) });
// Which pieces of work grew out of which
export const ties = (topics) => topics.flatMap(t => t.links.map(k => topics.find(x => x.key === k)).filter(Boolean).map(x => [t.id, x.id]));
export const near = (topics, t) => topics.filter(x => t.links.includes(x.key) || x.links.includes(t.key));
