import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Check, Film, Palette } from '../../lib/icons';
import { useGet } from '../../lib/useGet';
import { artFor } from '../../lib/art';
import { Art } from '../../components/Art';
import { MapStage } from '../../components/MapStage';
import { Spinner, plural } from '../../components/ui';

const VIDEO = /video|reel|film|edit|cut|shoot|footage|teaser|b-?roll|clip|animation|motion/i, DESIGN = /design|post|poster|story|stories|static|flyer|thumbnail|banner|logo|carousel|graphic|menu/i;
const iconOf = (i) => i.type === 'deliverable' ? (DESIGN.test(i.title) && !VIDEO.test(i.title) ? Palette : Film) : VIDEO.test(i.title) ? Film : DESIGN.test(i.title) ? Palette : Check;
const STATE = { done: ['Done', 'ok'], final: ['Final', 'ok'], review: ['In review', 'warn'], revision: ['Revision', 'warn'], in_progress: ['In progress', 'info'], draft: ['Draft', 'idle'], todo: ['To do', 'idle'] };
const monthOf = (p) => { const s = String(p.start_date || p.due_date || p.created_at || '').slice(0, 7); if (!s) return ''; const [y, m] = s.split('-'); return new Date(y, m - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }); };
const SHOW = 5, ITEM = 58, GAP = 34;

const useNarrow = () => { const q = '(max-width: 768px)'; const [n, set] = useState(() => matchMedia(q).matches); useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, []); return n; };

export const BrandMapPage = () => {
  const data = useGet(['/clients', '/projects', '/tasks', '/deliverables']);
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState({});
  const narrow = useNarrow();
  const [clients, projects, tasks, deliverables] = data || [[], [], [], []];
  const ranked = useMemo(() => clients.map(c => ({ ...c, n: projects.filter(p => p.client_id === c.id).length })).sort((a, b) => b.n - a.n), [clients, projects]);
  const brand = clients.find(c => c.id === params.get('brand')) || ranked[0];

  const map = useMemo(() => {
    if (!brand) return null;
    const ps = projects.filter(p => p.client_id === brand.id).sort((a, b) => String(b.start_date || b.created_at || '').localeCompare(String(a.start_date || a.created_at || '')));
    const loose = deliverables.filter(d => d.client_id === brand.id && !d.project_id);
    const list = ps.map(p => ({ id: p.id, title: p.title, month: monthOf(p), status: p.status, items: [
      ...deliverables.filter(d => d.project_id === p.id).map(d => ({ id: d.id, type: 'deliverable', title: d.title, status: d.status, to: '/admin/deliverables' })),
      ...tasks.filter(t => t.project_id === p.id).map(t => ({ id: t.id, type: 'task', title: t.title, status: t.status, who: t.assignee_name, to: `/admin/tasks?task=${t.id}` })),
    ] }));
    if (loose.length) list.push({ id: 'loose', title: 'Without a project', month: '', items: loose.map(d => ({ id: d.id, type: 'deliverable', title: d.title, status: d.status, to: '/admin/deliverables' })) });
    const tall = (p) => { const n = p.items.length, s = open[p.id] ? n : Math.min(n, SHOW); p.shown = p.items.slice(0, s); p.more = n - s; return Math.max(120, (s + (n > SHOW ? 1 : 0)) * ITEM) + GAP; };
    const nodes = [];
    if (narrow) {
      let y = 215;
      for (const p of list) { p.x = 34; p.y = y; tall(p); p.side = 1; let iy = y + 134; p.shown.forEach(i => { i.x = 74; i.y = iy; iy += ITEM; }); p.moreY = iy; y = iy + (p.items.length > SHOW ? ITEM : 0) + 26; nodes.push(p); }
      return { list: nodes, h: y };
    }
    const sides = [[], []], sum = [0, 0];
    for (const p of list) { p.h = tall(p); const s = sum[0] <= sum[1] ? 0 : 1; sides[s].push(p); sum[s] += p.h; }
    sides.forEach((col, s) => { let y = -sum[s] / 2; const dir = s ? -1 : 1; for (const p of col) { p.side = dir; p.x = dir * 290; p.y = y + (p.h - GAP) / 2; const rows = p.shown.length + (p.items.length > SHOW ? 1 : 0); let iy = p.y - (rows - 1) * ITEM / 2; p.shown.forEach(i => { i.x = dir * 470; i.y = iy; iy += ITEM; }); p.moreY = iy; y += p.h; nodes.push(p); } });
    const lone = !sides[1].length;
    return { list: nodes, bounds: { w: lone ? 900 : 1420, h: Math.max(...sum, 420), cx: lone ? 270 : 0 } };
  }, [brand, projects, tasks, deliverables, open, narrow]);

  if (!data) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  if (!brand) return <div className="map-page"><div className="map-title"><h1>No brands yet.</h1><p>Add a client and its map grows here.</p><Link to="/admin/clients" className="btn btn-primary">Add a client</Link></div></div>;

  const link = (a, b) => { const k = (a.x + b.x) / 2; return narrow ? `M${a.x} ${a.y}C${a.x} ${b.y} ${a.x} ${b.y} ${b.x} ${b.y}` : `M${a.x} ${a.y}C${k} ${a.y} ${k} ${b.y} ${b.x} ${b.y}`; };
  const start = narrow ? { x: 14, y: 150 } : { x: 0, y: 0 };
  const body = (
    <>
      <svg className="map-lines" aria-hidden="true">{map.list.map((p, n) => (
        <g key={p.id}><path d={link(start, narrow ? { x: p.x, y: p.y + 36 } : { x: p.x - p.side * 110, y: p.y })} stroke={brand.color || '#14656D'} strokeWidth="5" className="line-work" pathLength="1" style={{ '--i': n }}/>
          {[...p.shown, ...(p.items.length > SHOW ? [{ id: 'm', x: p.shown[0].x, y: p.moreY }] : [])].map((i, j) => <path key={i.id} d={link(narrow ? { x: p.x + 14, y: p.y + 100 } : { x: p.x + p.side * 110, y: p.y }, { x: i.x, y: i.y + (narrow ? 24 : 0) })} className="line-leaf" pathLength="1" style={{ '--i': n * 2 + j + 3 }}/>)}</g>))}</svg>
      <div className="brand-core" style={{ ...(narrow ? {} : { left: 0, top: 0 }), '--c': brand.color || '#14656D' }}><span className="vt-morph"><Art id={artFor(brand)} size={narrow ? 150 : 220} key={brand.id}/></span><h2>{brand.company_name}</h2></div>
      {map.list.map((p, n) => { const done = p.items.filter(i => ['done', 'final'].includes(i.status)).length; return (
        <div key={p.id}>
          <div className="mm-project" style={{ left: p.x, top: p.y, '--i': n, '--c': brand.color || '#14656D' }}>
            <small>{p.month || 'Deliverables'}</small><b>{p.title}</b>
            <span className="mm-bar"><i style={{ '--w': p.items.length ? done / p.items.length : 0 }}/></span><em>{p.items.length ? `${done} of ${p.items.length} done` : 'Nothing inside yet'}</em>
          </div>
          {p.shown.map((i, j) => { const Icon = iconOf(i), [label, tone] = STATE[i.status] || [i.status, 'idle']; return (
            <Link key={i.id} to={i.to} data-vt="zoom" className={`mm-item ${p.side < 0 && !narrow ? 'left' : ''}`} style={{ left: i.x, top: i.y, '--i': n * 2 + j + 4 }}><span className={`mm-icon t-${tone}`}><Icon size={16}/></span><span><b>{i.title}</b><small>{[label, i.who].filter(Boolean).join(' · ')}</small></span></Link>); })}
          {p.items.length > SHOW && <button className={`mm-more ${p.side < 0 && !narrow ? 'left' : ''}`} style={{ left: p.shown[0].x, top: p.moreY }} onClick={() => setOpen(o => ({ ...o, [p.id]: !o[p.id] }))}>{open[p.id] ? 'Show less' : `${p.more} more`}</button>}
        </div>); })}
    </>
  );
  return (
    <div className="map-page brand-map">
      <div className="map-title"><h1>{brand.company_name}, <span className="marker">every piece.</span></h1><p>{plural(map.list.filter(p => p.id !== 'loose').length, 'project')}, {plural(map.list.reduce((s, p) => s + p.items.length, 0), 'piece')} of work.</p></div>
      <div className="brand-dock" role="group" aria-label="Choose a brand">{ranked.map(c => (
        <button key={c.id} aria-pressed={c.id === brand.id} onClick={() => { setOpen({}); setParams({ brand: c.id }, { replace: true }); }}><Art id={artFor(c)} size={46} small float={false}/><span>{c.company_name}</span></button>))}</div>
      {narrow ? <div className="mm-narrow" key={brand.id} style={{ height: map.h }}>{body}</div> : <MapStage bounds={map.bounds} key={brand.id} label={`Mind map of ${brand.company_name}`}>{body}</MapStage>}
      {map.list.length === 0 && <div className="map-empty">No projects yet. <Link to="/admin/projects">Start the first one</Link></div>}
    </div>
  );
};
