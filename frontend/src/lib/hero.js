// Everyone's character, drawn here from a few numbers: no pictures to load, and every pose comes from the same parts.
const INK = '#0B0D12';
export const SKIN = ['#FFE0C7', '#F3C39B', '#DBA06F', '#B97745', '#8A5430', '#5B3620'];
export const PAINT = ['#E5301C', '#FF8A1F', '#FFC400', '#2BD17E', '#37C5FF', '#1F63E9', '#7443F0', '#F76DB3'];
export const HAIR = ['#15161C', '#4A2C1B', '#8C5327', '#D9A441', '#B9BEC9', '#D8402B', '#2F6BFF', '#E14FA4'];
export const PARTS = {
  hair: ['Spiky', 'Bob', 'Long', 'Topknot', 'Curly', 'Ponytail', 'Swept', 'Headscarf'], eyes: ['Round', 'Sharp', 'Calm', 'Starry'],
  outfit: ['Samurai', 'Jacket', 'Hoodie', 'Long coat'], extra: ['Nothing', 'Headband', 'Glasses', 'Headphones', 'Beard'], weapon: ['Katana', 'Spear', 'Giant brush', 'War fan'] };
export const SIZES = { skin: 6, hair: 8, hairColor: 8, eyes: 4, outfit: 4, color: 8, extra: 5, weapon: 4 };
// Someone who hasn't made one yet still gets their own, always the same one
export const heroFor = (id, saved) => { if (saved && Object.keys(SIZES).every(k => Number.isInteger(saved[k]))) return saved; let h = 2166136261; for (const c of String(id)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; const a = {}; for (const [k, n] of Object.entries(SIZES)) { h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0; a[k] = h % (k === 'hair' ? 7 : k === 'extra' ? 4 : n); } return a; };
export const randomHero = () => Object.fromEntries(Object.entries(SIZES).map(([k, n]) => [k, Math.floor(Math.random() * n)]));

const limb = (pts, color, w = 19) => { const d = `M${pts.map(p => p.join(' ')).join('L')}`, a = `fill="none" stroke-linecap="round" stroke-linejoin="round"`; return `<path d="${d}" ${a} stroke="${INK}" stroke-width="${w + 9}"/><path d="${d}" ${a} stroke="${color}" stroke-width="${w}"/>`; };
const fist = ([x, y], skin, r = 11.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${skin}" stroke="${INK}" stroke-width="5"/>${r > 13 ? `<path d="M${x - 8} ${y - 3}h16M${x - 3} ${y - 11}v8M${x + 4} ${y - 11}v8" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` : ''}`;
const shoe = ([x, y], to = 1) => `<path d="M${x - 10 * to} ${y - 6}h${12 * to}q${14 * to} 2 ${15 * to} 14h${-27 * to}z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>`;
// [left arm, right arm, left leg, right leg, shoe directions, face, weapon at, weapon angle]
const POSES = {
  idle: { L: [[72, 150], [54, 172], [60, 196]], R: [[128, 150], [146, 172], [140, 196]], l: [[86, 208], [84, 244]], r: [[114, 208], [116, 244]], face: 'smile' },
  cheer: { L: [[72, 152], [44, 168], [70, 190]], R: [[128, 148], [166, 108], [170, 42]], l: [[86, 208], [62, 226], [76, 248]], r: [[114, 208], [142, 220], [156, 200]], face: 'joy', big: true },
  both: { L: [[72, 148], [34, 108], [30, 42]], R: [[128, 148], [166, 108], [170, 42]], l: [[86, 208], [66, 228], [60, 248]], r: [[114, 208], [134, 228], [140, 248]], face: 'joy', big: true },
  ready: { L: [[72, 152], [92, 182], [136, 178]], R: [[128, 150], [156, 166], [146, 168]], l: [[86, 208], [58, 226], [52, 246]], r: [[114, 208], [142, 222], [150, 246]], face: 'fierce', hold: [140, 172], turn: -58 },
  strike: { L: [[72, 152], [112, 164], [160, 150]], R: [[128, 150], [154, 146], [176, 144]], l: [[86, 208], [46, 222], [24, 244]], r: [[114, 208], [152, 214], [168, 246]], face: 'shout', hold: [170, 146], turn: 12 },
  win: { L: [[72, 152], [40, 160], [26, 186]], R: [[128, 148], [166, 108], [170, 42]], l: [[86, 208], [74, 244]], r: [[114, 208], [128, 244]], face: 'joy', big: true, hold: [26, 186], turn: -92 },
};
const FACE = (kind, e, skin) => {
  const dark = `stroke="${INK}" stroke-width="5.500" stroke-linecap="round" fill="none"`, cheek = `<g fill="#FF6A7A" opacity=".45"><circle cx="66" cy="101" r="7"/><circle cx="134" cy="101" r="7"/></g>`;
  const brow = kind === 'fierce' || kind === 'shout' ? `<path d="M66 72l22 8M134 72l-22 8" ${dark}/>` : '';
  const eyes = kind === 'joy' ? `<path d="M68 92q10-14 20 0M112 92q10-14 20 0" ${dark}/>` : kind === 'fierce' || kind === 'shout' ? `<path d="M67 82l23 7q-3 12-13 12t-10-19zM133 82l-23 7q3 12 13 12t10-19z" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="80" cy="92" r="5" fill="${INK}"/><circle cx="120" cy="92" r="5" fill="${INK}"/>`
    : [`<circle cx="78" cy="90" r="8" fill="${INK}"/><circle cx="122" cy="90" r="8" fill="${INK}"/><circle cx="81" cy="87" r="2.800" fill="#fff"/><circle cx="125" cy="87" r="2.800" fill="#fff"/>`,
      `<path d="M66 86q12-8 23 4-4 9-12 8t-11-12zM134 86q-12-8-23 4 4 9 12 8t11-12z" fill="${INK}"/><circle cx="80" cy="89" r="2.600" fill="#fff"/><circle cx="120" cy="89" r="2.600" fill="#fff"/>`,
      `<path d="M68 88q10 7 20 0M112 88q10 7 20 0" ${dark}/>`,
      `<path d="M78 78l3.500 8 8.500 1-6 6 1.500 8.500-7.500-4-7.500 4 1.500-8.500-6-6 8.500-1zM122 78l3.500 8 8.500 1-6 6 1.500 8.500-7.500-4-7.500 4 1.500-8.500-6-6 8.500-1z" fill="${INK}"/>`][e];
  const mouth = kind === 'joy' ? `<path d="M84 104h32q-2 20-16 20t-16-20z" fill="#7A1020" stroke="${INK}" stroke-width="4.500" stroke-linejoin="round"/><path d="M88 106h24v5H88z" fill="#fff"/>` : kind === 'shout' ? `<path d="M88 106q12-7 24 0 2 14-12 15t-12-15z" fill="#7A1020" stroke="${INK}" stroke-width="4.500"/>` : kind === 'fierce' ? `<path d="M90 111h20" ${dark}/>` : `<path d="M89 108q11 10 22 0" ${dark}/>`;
  return cheek + brow + eyes + mouth;
};
const st = `stroke="${INK}" stroke-width="5.500" stroke-linejoin="round"`;
const BACK = [ // hair behind the head
  () => '', c => `<path d="M48 78q0-46 52-46t52 46v44q-18 8-24-4H72q-6 12-24 4z" fill="${c}" ${st}/>`, c => `<path d="M46 78q0-48 54-48t54 48l8 92q-20 12-34 2H72q-14 10-34-2z" fill="${c}" ${st}/>`,
  c => `<path d="M90 34q-14-28 10-28t10 28z" fill="${c}" ${st}/>`, c => `<path d="M50 112q-24-14-12-36-10-26 18-34 10-22 34-14 22-14 38 6 28 0 26 28 18 22-4 38 4 22-20 22H66q-18 4-16-10z" fill="${c}" ${st}/>`,
  c => `<path d="M138 46q44-6 46 34 2 34-18 56 2-34-14-48-16-12-14-42z" fill="${c}" ${st}/>`, () => '', (c, p) => `<path d="M42 92q-4-62 58-62t58 62q2 40 14 66-72 26-144 0 12-26 14-66z" fill="${p}" ${st}/>`];
const FRONT = [
  c => `<path d="M50 88q-12-22-2-40l12 8q2-24 22-32l4 14q14-20 34-18l-4 14q22-4 32 14l-12 4q16 14 12 36-8-16-20-22-4 10-14 12 2-8-2-14-14 14-34 14 4-6 4-12-22 4-32 22z" fill="${c}" ${st}/>`,
  c => `<path d="M50 92q-4-60 50-60t50 60q-8-22-20-28-34 12-62 0-12 8-18 28z" fill="${c}" ${st}/>`, c => `<path d="M50 94q-6-62 50-62t50 62q-6-26-34-42-10 24-44 24-16 2-22 18z" fill="${c}" ${st}/>`,
  c => `<path d="M52 84q-2-50 48-50t48 50q-8-22-22-26H74q-14 4-22 26z" fill="${c}" ${st}/>`, c => `<path d="M54 80q0-16 14-18 4-16 20-12 12-12 26 0 16-4 20 12 14 4 12 20-10-12-22-8-12 8-24 0-12 8-24 0-12-4-22 6z" fill="${c}" ${st}/>`,
  c => `<path d="M51 86q-2-54 49-54t49 54q-6-18-18-24l-6 8q-26-2-40-18-10 22-34 34z" fill="${c}" ${st}/>`, c => `<path d="M50 88q-8-50 36-58 40-8 60 22 10 18 4 36-4-18-20-26-26 6-52-6-8 16-28 32z" fill="${c}" ${st}/>`,
  (c, p) => `<path d="M50 94q-8-62 50-62t50 62q2 22-10 36 8-32-4-50-16-20-36-20t-36 20q-12 18-4 50-12-14-10-36z" fill="${p}" ${st}/>`];
const EXTRA = [() => '', p => `<path d="M50 66q50-18 100 0l1 13q-51-18-102 0z" fill="${p === '#E5301C' ? '#fff' : '#E5301C'}" ${st}/><path d="M150 68l26-10-4 16 12 10-34-4z" fill="${p === '#E5301C' ? '#fff' : '#E5301C'}" ${st}/>`,
  () => `<g fill="rgba(255,255,255,.28)" stroke="${INK}" stroke-width="5"><circle cx="78" cy="91" r="16"/><circle cx="122" cy="91" r="16"/><path d="M94 90q6-5 12 0M62 88l-11-4M138 88l11-4" fill="none"/></g>`,
  p => `<path d="M46 84q0-58 54-58t54 58" fill="none" stroke="${INK}" stroke-width="13"/><path d="M46 84q0-58 54-58t54 58" fill="none" stroke="#fff" stroke-width="5"/><rect x="36" y="78" width="18" height="32" rx="8" fill="${p}" ${st}/><rect x="146" y="78" width="18" height="32" rx="8" fill="${p}" ${st}/>`,
  (p, h) => `<path d="M54 98q4 40 46 40t46-40q-8 10-20 6-12-8-26-8t-26 8q-12 4-20-6zM88 108q12-6 24 0-4 12-12 12t-12-12z" fill="${h}" fill-rule="evenodd" ${st}/>`];
const BODY = (o, p, skin) => [
  `<path d="M70 138q30-12 60 0l10 78H60z" fill="${p}" ${st}/><path d="M78 136l22 34 22-34" fill="${skin}" ${st}/><path d="M60 136l-18 10 2 22 24-4zM140 136l18 10-2 22-24-4z" fill="#fff" ${st}/><path d="M46 156l20-4M154 156l-20-4" stroke="${INK}" stroke-width="4"/><rect x="62" y="184" width="76" height="15" fill="#fff" ${st}/><path d="M94 184h12v15H94z" fill="${INK}"/>`,
  `<path d="M70 138q30-12 60 0l6 74H64z" fill="${p}" ${st}/><path d="M86 134h28l-4 78H90z" fill="#fff" ${st}/><path d="M76 170h10M114 170h10" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`,
  `<path d="M70 140q30-14 60 0l8 74H62z" fill="${p}" ${st}/><path d="M72 142q28 22 56 0-4-12-28-12t-28 12z" fill="${p}" ${st}/><path d="M92 154v18M108 154v18" stroke="#fff" stroke-width="5" stroke-linecap="round"/><path d="M78 186h44l4 20H74z" fill="none" ${st}/>`,
  `<path d="M70 138q30-12 60 0l20 92-30-8-20-60-20 60-30 8z" fill="${p}" ${st}/><path d="M82 134l18 34 18-34 10 8-28 46-28-46z" fill="#fff" ${st}/>`][o];
const WEAPON = (w, p) => [
  `<path d="M-26-5h34v10h-34z" fill="${p}" ${st}/><path d="M6-12h8v24H6z" fill="#FFC400" ${st}/><path d="M14-6q74-12 124 6-60 8-124 6z" fill="#fff" ${st}/><path d="M22 1h84" stroke="#AEB6C4" stroke-width="3"/>`,
  `<path d="M-90-4h196v8H-90z" fill="#8C5327" ${st}/><path d="M104-13q34 2 48 13-14 11-48 13z" fill="#fff" ${st}/><path d="M92 4l-12 28-6-26z" fill="${p}" ${st}/>`,
  `<path d="M-50-6H74V6H-50z" fill="#D9A441" ${st}/><path d="M72-11h16v22H72z" fill="#B9BEC9" ${st}/><path d="M88-16q34-8 58 16-24 24-58 16z" fill="${p}" ${st}/>`,
  `<path d="M0 0l96-58q26 26 26 58t-26 58z" fill="#fff" ${st}/><path d="M36-22q12 22 0 44l60 36q26-58 0-116z" fill="${p}" ${st}/><path d="M0 0l112-30M0 0h122M0 0l112 30" stroke="${INK}" stroke-width="4"/>`][w];

// a: the numbers. pose: how they stand. `crop` shows only the face, for the small round pictures.
export const heroSvg = (a, { pose = 'idle', crop, armed } = {}) => {
  const P = POSES[pose] || POSES.idle, skin = SKIN[a.skin], p = PAINT[a.color], h = HAIR[a.hairColor], sleeve = a.outfit === 0 ? '#fff' : p, trousers = a.outfit === 0 ? '#2A3140' : '#39435A', tip = (l) => l[l.length - 1];
  const held = P.hold && armed !== false ? `<g class="champ-weapon" transform="translate(${P.hold}) rotate(${P.turn})">${WEAPON(a.weapon, p)}</g>` : '';
  const head = `<g class="champ-head"><circle cx="52" cy="92" r="9" fill="${skin}" ${st}/><circle cx="148" cy="92" r="9" fill="${skin}" ${st}/><path d="M52 84q0-46 48-46t48 46q0 46-48 46T52 84z" fill="${skin}" ${st}/>${a.extra === 4 ? EXTRA[4](p, h) : ''}${FACE(crop ? 'smile' : P.face, a.eyes, skin)}${FRONT[a.hair](h, p)}${a.extra === 4 ? '' : EXTRA[a.extra](p, h)}</g>`;
  if (crop) return `<svg viewBox="38 16 124 124" aria-hidden="true">${BACK[a.hair](h, p)}${head}</svg>`;
  return `<svg class="champ p-${pose}" viewBox="0 0 200 262" overflow="visible" aria-hidden="true">${BACK[a.hair](h, p)}${limb(P.l, trousers)}${limb(P.r, trousers)}${shoe(tip(P.l), pose === 'strike' || pose === 'ready' ? 1 : -1)}${shoe(tip(P.r))}${pose === 'strike' || pose === 'ready' ? '' : limb(P.L, sleeve, 17)}${BODY(a.outfit, p, skin)}${head}${pose === 'strike' || pose === 'ready' ? limb(P.L, sleeve, 17) : ''}${held}${fist(tip(P.L), skin, pose === 'both' ? 15 : 11.5)}${limb(P.R, sleeve, 17)}${fist(tip(P.R), skin, P.big ? 16 : 11.5)}</svg>`;
};
