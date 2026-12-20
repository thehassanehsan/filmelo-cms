import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { artUrl } from '../lib/art';
import { ArrowRight, Check, Plus } from '../lib/icons';
import { spread, trail } from '../lib/mind';
import { useWorkspace } from '../context/WorkspaceContext';
import { BrandFace } from './BrandFace';
import { MapStage } from './MapStage';

export const useNarrow = () => { const q = '(max-width: 900px)'; const [n, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return n; };
const STATE = { todo: 'To do', draft: 'Draft', in_progress: 'Underway', review: 'In review', revision: 'Needs changes', done: 'Completed', final: 'Final' };

const Face = ({ n, size }) => n.initials ? <i className="mind-who">{n.initials}</i> : n.brand ? <BrandFace brand={n.brand} size={size}/> : null;

// Tasks open where you are; files open their page
const Leaf = ({ n, style, children }) => { const { setTaskId } = useWorkspace(), c = `mind-node leaf s-${n.status}`; return n.pick ? <button className={c} style={style} onClick={n.pick} data-node={n.id}>{children}</button> : n.task ? <button className={c} style={style} onClick={() => setTaskId(n.task)}>{children}</button> : <Link to={n.to} className={c} style={style}>{children}</Link>; };

const Node = ({ n, open, flip, style }) => {
  if (n.kind === 'more') return <button className="mind-node more" style={style} onClick={() => flip(n.id)}>{n.name}</button>;
  if (n.kind === 'leaf') return <Leaf n={n} style={style}><i className="mind-dot">{['done', 'final'].includes(n.status) && <Check size={12} strokeWidth={3}/>}</i><span><b>{n.name}</b><small className={n.late ? 'late' : ''}>{[!n.pick && STATE[n.status], n.note].filter(Boolean).join(' · ')}</small></span></Leaf>;
  const on = !!open[n.id] && n.kids.length > 0;
  return <div className={`mind-node ${n.kind} ${on ? 'on' : ''}`} style={style}>
    <button onClick={() => flip(n.id)} aria-expanded={on} disabled={!n.kids.length}><Face n={n} size={42}/><span><b>{n.name}</b><small>{n.note}</small></span>{n.kids.length > 0 && <em aria-hidden="true">{on ? '–' : <Plus size={15} strokeWidth={3}/>}</em>}</button>
    {on && n.to && <Link to={n.to} className="mind-open" aria-label={`Open ${n.name}`}><ArrowRight size={17}/></Link>}
  </div>;
};
const Root = ({ root, style }) => <div className="mind-root" style={style}>{root.initials ? <i className="mind-who">{root.initials}</i> : root.art ? <img src={artUrl(root.art, true)} alt="" width="64" height="64"/> : <div className="fm-logo-mark"/>}<b>{root.name}</b></div>;

// Tap a branch and its own branches grow out of it. `inline` sits in a page and scrolls with it.
export const MindMap = ({ root, inline, label, start, ties, boxed }) => {
  const narrow = useNarrow(), flat = inline || narrow;
  const [open, setOpen] = useState(start || {}), [hot, setHot] = useState(null);
  const flip = (id) => setOpen(o => ({ ...o, [id]: !o[id] }));
  const map = useMemo(() => { if (flat) return trail(root, open); const m = spread(root, open); return boxed ? { ...m, bounds: { ...m.bounds, w: m.bounds.w + 190 } } : m; }, [root, open, flat, boxed]); // room for the threads at the sides
  const lines = <svg className="mind-lines" aria-hidden="true">{map.lines.map(l => <path key={l.id} d={l.d} stroke={l.color} strokeWidth={Math.max(3, 11 - l.depth * 3)} pathLength="1"/>)}</svg>;
  // Dashed threads between branches that belong together; pointing at one lights up its own
  const threads = ties && !flat && ties.map(([a, b]) => [map.nodes.find(n => n.id === a), map.nodes.find(n => n.id === b)]).filter(([a, b]) => a && b).map(([a, b]) => { const same = a.dir === b.dir, ax = a.x - (same ? -1 : 1) * a.dir * a.w / 2, bx = b.x - (same ? -1 : 1) * b.dir * b.w / 2, out = same ? a.dir * Math.min(150, 46 + Math.abs(a.y - b.y) * .22) : 0, on = hot === a.id || hot === b.id; return <path key={`${a.id}${b.id}`} className={`tie ${on ? 'on' : ''}`} stroke={a.color} d={same ? `M${ax} ${a.y}C${ax + out} ${a.y} ${bx + out} ${b.y} ${bx} ${b.y}` : `M${ax} ${a.y}C${ax - a.dir * 220} ${a.y} ${bx - b.dir * 220} ${b.y} ${bx} ${b.y}`}/>; });
  const point = ties && { onPointerOver: e => setHot(e.target.closest('[data-node]')?.dataset.node || null), onFocus: e => setHot(e.target.closest('[data-node]')?.dataset.node || null), onBlur: () => setHot(null) };
  if (flat) return <div className="mind flat" style={{ height: map.h }} role="group" aria-label={label}>{lines}<Root root={root}/>{map.nodes.map(n => <Node key={n.id} n={n} open={open} flip={flip} style={{ left: n.x, top: n.y, right: 0, '--c': n.color }}/>)}</div>;
  return <MapStage bounds={map.bounds} label={label} boxed={boxed}><div className={`mind ${hot ? 'lit' : ''}`} {...point}>{lines}{threads && <svg className="mind-lines" aria-hidden="true">{threads}</svg>}{map.nodes.map(n => <Node key={n.id} n={n} open={open} flip={flip} style={{ left: n.x, top: n.y, width: n.w, '--c': n.color }}/>)}<Root root={root}/></div></MapStage>;
};
