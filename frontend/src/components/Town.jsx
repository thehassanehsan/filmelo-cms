import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CH, CW, LH, LW, buildTown, hash, route } from '../lib/town';
import { artUrl } from '../lib/art';

const Tree = ({ x, y, r = 14 }) => <g><circle cx={x + 5} cy={y + 6} r={r} className="t-shade"/><circle cx={x} cy={y} r={r} className="t-tree"/><circle cx={x - r * .28} cy={y - r * .28} r={r * .52} className="t-leaf"/></g>;

// Four kinds of roof, all seen straight from above
const Roof = ({ x, y, w, h, kind, color }) => {
  const a = x - w / 2, b = y - h / 2, c = x + w / 2, d = y + h / 2, k = h / 2;
  return <g><path d={`M${a + 12} ${b + 12}H${c + 12}V${d + 12}H${a + 12}Z`} className="t-shade"/>
    <rect x={a} y={b} width={w} height={h} fill={color} className="t-line"/>
    {kind === 0 && <><path d={`M${a} ${b}L${a + k} ${y}H${c - k}L${c} ${b}Z`} className="t-lit"/><path d={`M${c} ${b}L${c - k} ${y}L${c} ${d}Z`} className="t-dark"/><path d={`M${a} ${d}L${a + k} ${y}H${c - k}L${c} ${d}Z`} className="t-dim"/><path d={`M${a} ${b}L${a + k} ${y}L${a} ${d}M${c} ${b}L${c - k} ${y}L${c} ${d}M${a + k} ${y}H${c - k}`} className="t-ridge"/></>}
    {kind === 1 && <><rect x={a} y={y} width={w} height={h / 2} className="t-dark"/>{[1, 2, 3, 4, 5].map(i => <path key={i} d={`M${a + w * i / 6} ${b}V${d}`} className="t-tile"/>)}<path d={`M${a} ${y}H${c}`} className="t-ridge"/></>}
    {kind === 2 && <><rect x={a + 9} y={b + 9} width={w - 18} height={h - 18} className="t-dim t-line thin"/><rect x={c - 46} y={b + 20} width={24} height={18} className="t-unit"/><rect x={a + 22} y={d - 36} width={30} height={16} className="t-unit"/></>}
    {kind === 3 && <><path d={`M${x} ${b}H${c}V${d}H${x}Z`} className="t-dark"/><path d={`M${x} ${b}V${d}`} className="t-ridge"/><circle cx={a + 24} cy={b + 24} r="9" className="t-unit"/></>}</g>;
};
const Ground = ({ x, y }) => <><rect x={x - LW / 2 - 10} y={y - LH / 2 - 10} width={LW + 20} height={LH + 20} rx="14" className="t-walk"/><rect x={x - LW / 2} y={y - LH / 2} width={LW} height={LH} rx="8" className="t-lot"/></>;

const Filler = ({ x, y, r, c }) => {
  const h = hash(`${r}:${c}`), kind = h % 5;
  if (kind === 0) return <g><Ground x={x} y={y}/><path d={`M${x - 70} ${y + 10}q-6 -52 52 -50t92 22q24 46 -38 54t-106 -26Z`} className="t-water"/><Tree x={x - 84} y={y - 56}/><Tree x={x + 84} y={y + 56} r={17}/></g>;
  if (kind === 1) return <g><Ground x={x} y={y}/>{[[-76, -48, 16], [-30, -56, 12], [30, -40, 18], [80, -52, 13], [-60, 8, 13], [0, 10, 17], [66, 14, 15], [-80, 54, 15], [-24, 56, 13], [36, 58, 16]].map(([a, b, s], i) => <Tree key={i} x={x + a} y={y + b} r={s}/>)}</g>;
  return <g><Ground x={x} y={y}/><g className="t-grey"><Roof x={x - 46} y={y - 4} w={92} h={118} kind={h % 4} color="var(--t-grey)"/><Roof x={x + 58} y={y + (h % 2 ? 26 : -26)} w={78} h={76} kind={(h >> 3) % 4} color="var(--t-grey)"/></g></g>;
};

// Cars are their own little layers, so the town under them is never redrawn
const Car = ({ y, vertical, span, color, t, d }) => <i className={`t-car ${vertical ? 'v' : ''}`} style={{ '--a': `${-span}px`, '--b': `${span}px`, '--at': `${y}px`, animationDuration: `${t}s`, animationDelay: `-${d}s` }} aria-hidden="true"><svg width="38" height="22" viewBox="-19 -11 38 22"><rect x="-17" y="-9" width="34" height="18" rx="5" fill={color} className="t-line thin"/><rect x="-5" y="-7" width="11" height="14" rx="2" className="t-glass"/></svg></i>;

// The whole town as one drawing, with the buildings and people as real buttons on top
export const Town = ({ t, pick, onPick }) => {
  const node = pick && t.pos.get(pick), Tag = onPick ? 'button' : 'span';
  const lit = new Set(!node ? [] : node.kind === 'person' ? [node.id, ...node.on.keys()] : [node.id, ...(node.people || [])]);
  const off = (id) => node && !lit.has(id) ? 'off' : '';
  const W = (t.cols + 4) * CW, H = (t.rows + 4) * CH, walkers = !node ? [] : node.kind === 'person' ? [...node.on.keys()].map(b => [node, t.pos.get(b)]) : [...node.people].map(id => [t.pos.get(id), node]);
  const streetsX = Array.from({ length: t.cols + 5 }, (_, i) => (i - 2 - t.cols / 2) * CW), streetsY = Array.from({ length: t.rows + 5 }, (_, i) => (i - 2 - t.rows / 2) * CH);
  const act = (id) => onPick ? { onClick: () => onPick(pick === id ? null : id), 'aria-pressed': pick === id } : {};
  return <>
    <svg className="town" viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} style={{ width: W, height: H, left: -W / 2, top: -H / 2 }} aria-hidden="true">
      <rect x={-W / 2} y={-H / 2} width={W} height={H} className="t-road"/>
      {streetsX.map(x => <path key={x} d={`M${x} ${-H / 2}V${H / 2}`} className="t-mark"/>)}{streetsY.map(y => <path key={y} d={`M${-W / 2} ${y}H${W / 2}`} className="t-mark"/>)}
      <g className={node ? 'off' : ''}>{t.filler.map(f => <Filler key={`${f.r}:${f.c}`} {...f}/>)}</g>
      {t.lots.map(b => <g key={b.id} className={off(b.id)}><Ground x={b.x} y={b.y}/><Tree x={b.x - 92} y={b.y + 66} r={11}/><Tree x={b.x + 92} y={b.y - 64} r={12}/><Roof x={b.x} y={b.y - 10} w={150} h={112} kind={hash(b.name) % 4} color={b.color}/></g>)}
      <g className={node ? 'off' : ''}><Ground x={t.hq.x} y={t.hq.y}/><circle cx={t.hq.x + 8} cy={t.hq.y - 2} r="66" className="t-shade"/><circle cx={t.hq.x} cy={t.hq.y - 10} r="66" className="t-hq t-line"/><circle cx={t.hq.x} cy={t.hq.y - 10} r="46" className="t-hq2"/></g>
      {walkers.map(([p, b]) => p && b && <g key={p.id + b.id}><path d={route(p, b)} className="t-way-edge"/><path d={route(p, b)} className="t-way"/></g>)}
    </svg>
    {onPick && <><Car y={streetsY[2] ?? 0} span={W / 2} color="#FFC21A" t={26} d={4}/><Car y={(streetsY[3] ?? 0) - 14} span={W / 2} color="#FF5A3C" t={34} d={20}/><Car vertical y={streetsX[3] ?? 0} span={H / 2} color="#2AA9FF" t={22} d={9}/></>}
    <div className={`town-hq ${node ? 'off' : ''}`} style={{ left: t.hq.x, top: t.hq.y - 10 }}><div className="fm-logo-mark"/><b>Filmelo HQ</b></div>
    {t.lots.map(b => <Tag key={b.id} className={`town-lot ${off(b.id)} ${pick === b.id ? 'on' : ''}`} style={{ left: b.x, top: b.y - 10, '--c': b.color }} {...act(b.id)} aria-label={`${b.name}, ${b.open} open`}>
      {b.brand.picture ? <img className="town-pic" src={b.brand.picture} alt="" referrerPolicy="no-referrer" onError={e => { e.currentTarget.onerror = null; e.currentTarget.className = ''; e.currentTarget.src = artUrl(b.art, true); }}/> : <img src={artUrl(b.art, true)} alt=""/>}<b>{b.name}</b>{b.open > 0 && <em>{b.open}</em>}</Tag>)}
    {t.people.map(p => <Tag key={p.id} className={`town-person ${off(p.id)} ${pick === p.id ? 'on' : ''}`} style={{ left: p.x, top: p.y }} {...act(p.id)} aria-label={`${p.name}, ${p.open.length} open`}><i>{p.initials}</i><b>{p.name.split(' ')[0]}</b></Tag>)}
  </>;
};

export const useNarrow = () => { const q = '(max-width: 768px)'; const [n, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return n; };

// A still of the town inside a page. It never catches a scroll.
export const TownPeek = ({ w, who }) => {
  const narrow = useNarrow(), t = useMemo(() => buildTown(w, narrow), [w, narrow]), box = useRef(), [wide, setWide] = useState(0);
  useLayoutEffect(() => { const f = () => setWide(box.current?.clientWidth || 0); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const k = Math.min(.95, wide / t.bounds.w), h = t.bounds.h * k;
  return <div className="town-peek" ref={box} style={{ height: h || 300 }}><div className="town-world" style={{ transform: `translate(${wide / 2}px,${h / 2 - 14 * k}px) scale(${k})`, '--gk': k }}><Town t={t} pick={who}/></div></div>;
};
