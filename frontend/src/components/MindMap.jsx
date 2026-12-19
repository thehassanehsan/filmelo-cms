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
const Leaf = ({ n, style, children }) => { const { setTaskId } = useWorkspace(), c = `mind-node leaf s-${n.status}`; return n.task ? <button className={c} style={style} onClick={() => setTaskId(n.task)}>{children}</button> : <Link to={n.to} className={c} style={style}>{children}</Link>; };

const Node = ({ n, open, flip, style }) => {
  if (n.kind === 'more') return <button className="mind-node more" style={style} onClick={() => flip(n.id)}>{n.name}</button>;
  if (n.kind === 'leaf') return <Leaf n={n} style={style}><i className="mind-dot">{['done', 'final'].includes(n.status) && <Check size={12} strokeWidth={3}/>}</i><span><b>{n.name}</b><small className={n.late ? 'late' : ''}>{[STATE[n.status], n.note].filter(Boolean).join(' · ')}</small></span></Leaf>;
  const on = !!open[n.id] && n.kids.length > 0;
  return <div className={`mind-node ${n.kind} ${on ? 'on' : ''}`} style={style}>
    <button onClick={() => flip(n.id)} aria-expanded={on} disabled={!n.kids.length}><Face n={n} size={42}/><span><b>{n.name}</b><small>{n.note}</small></span>{n.kids.length > 0 && <em aria-hidden="true">{on ? '–' : <Plus size={15} strokeWidth={3}/>}</em>}</button>
    {on && n.to && <Link to={n.to} className="mind-open" aria-label={`Open ${n.name}`}><ArrowRight size={17}/></Link>}
  </div>;
};
const Root = ({ root, style }) => <div className="mind-root" style={style}>{root.initials ? <i className="mind-who">{root.initials}</i> : root.art ? <img src={artUrl(root.art, true)} alt="" width="64" height="64"/> : <div className="fm-logo-mark"/>}<b>{root.name}</b></div>;

// Tap a branch and its own branches grow out of it. `inline` sits in a page and scrolls with it.
export const MindMap = ({ root, inline, label, start }) => {
  const narrow = useNarrow(), flat = inline || narrow;
  const [open, setOpen] = useState(start || {});
  const flip = (id) => setOpen(o => ({ ...o, [id]: !o[id] }));
  const map = useMemo(() => flat ? trail(root, open) : spread(root, open), [root, open, flat]);
  const lines = <svg className="mind-lines" aria-hidden="true">{map.lines.map(l => <path key={l.id} d={l.d} stroke={l.color} strokeWidth={Math.max(3, 11 - l.depth * 3)} pathLength="1"/>)}</svg>;
  if (flat) return <div className="mind flat" style={{ height: map.h }} role="group" aria-label={label}>{lines}<Root root={root}/>{map.nodes.map(n => <Node key={n.id} n={n} open={open} flip={flip} style={{ left: n.x, top: n.y, right: 0, '--c': n.color }}/>)}</div>;
  return <MapStage bounds={map.bounds} label={label}><div className="mind">{lines}{map.nodes.map(n => <Node key={n.id} n={n} open={open} flip={flip} style={{ left: n.x, top: n.y, width: n.w, '--c': n.color }}/>)}<Root root={root}/></div></MapStage>;
};
