import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, X } from '../../lib/icons';
import { api } from '../../utils/api';
import { useGet } from '../../lib/useGet';
import { artFor } from '../../lib/art';
import { dueDay } from '../../lib/tasks';
import { Art } from '../../components/Art';
import { MapStage } from '../../components/MapStage';
import { Roll, Spinner, fmtCurrency, plural } from '../../components/ui';

// People in the middle, their brands around them
const build = (tasks, users, clients) => {
  const byName = new Map(clients.map(c => [c.company_name, c]));
  const people = users.filter(u => u.role !== 'client' && u.is_active !== false).map(u => ({ id: u.id, kind: 'person', name: u.name, initials: u.avatar_initials || u.name?.[0], role: u.role, tasks: [], brands: new Map() }));
  const who = new Map(people.map(p => [p.id, p]));
  const brands = new Map();
  for (const c of clients) brands.set(c.company_name, { id: `b:${c.company_name}`, kind: 'brand', name: c.company_name, color: c.color || '#14656D', clientId: c.id, art: artFor(c), people: new Set(), count: tasks.filter(t => t.client_name === c.company_name && t.status !== 'done').length });
  for (const t of tasks) {
    const p = who.get(t.assigned_to); if (!p) continue;
    p.tasks.push(t);
    if (!t.client_name) continue;
    if (!brands.has(t.client_name)) { const c = byName.get(t.client_name); brands.set(t.client_name, { id: `b:${t.client_name}`, kind: 'brand', name: t.client_name, color: t.client_color || '#14656D', clientId: c?.id, art: artFor(c || t), people: new Set(), count: 0 }); }
    const b = brands.get(t.client_name); b.people.add(p.id);
    p.brands.set(b.id, (p.brands.get(b.id) || 0) + 1);
  }
  const nodes = [...people, ...brands.values()];
  const links = people.flatMap(p => [...p.brands].map(([b, n]) => ({ source: p.id, target: b, n, live: p.tasks.filter(t => `b:${t.client_name}` === b && t.status === 'in_progress').length })));
  // People are connected when they share brands
  const ties = [];
  people.forEach((a, i) => people.slice(i + 1).forEach(b => { const shared = [...a.brands.keys()].filter(k => b.brands.has(k)); if (shared.length) ties.push({ a: a.id, b: b.id, shared }); }));

  // Two calm orbits: people inside, brands outside. Each brand takes the free
  // place closest to whoever handles it, then neighbours swap while it shortens the lines.
  const wide = innerWidth > 768 ? 1.42 : .92;
  const inner = Math.max(165, people.length * 36), outer = Math.max(inner + 165, brands.size * 34);
  const at = (i, n, r, turn = 0) => { const a = (i + turn) / n * Math.PI * 2 - Math.PI / 2; return { x: Math.cos(a) * r * wide, y: Math.sin(a) * r }; };
  people.forEach((p, i) => Object.assign(p, at(i, people.length, inner)));
  const ring = [...brands.values()], slot = (i) => at(i, ring.length, outer, .5);
  const reach = (b, i) => { const s = slot(i); return [...b.people].reduce((sum, id) => { const p = who.get(id); return sum + Math.hypot(p.x - s.x, p.y - s.y) * (p.brands.get(b.id) || 1); }, 0); };
  for (let pass = 0; pass < 12; pass++) for (let i = 0; i < ring.length; i++) for (let j = i + 1; j < ring.length; j++)
    if (reach(ring[i], j) + reach(ring[j], i) < reach(ring[i], i) + reach(ring[j], j) - .01) [ring[i], ring[j]] = [ring[j], ring[i]];
  ring.forEach((b, i) => Object.assign(b, slot(i)));
  const pos = new Map(nodes.map(n => [n.id, n]));
  const ex = Math.max(...nodes.map(n => Math.abs(n.x)), 300), ey = Math.max(...nodes.map(n => Math.abs(n.y)), 300);
  return { people, brands: [...brands.values()], links, ties, pos, bounds: { w: ex * 2 + 170, h: ey * 2 + 170 } };
};

const curve = (a, b, bend = .12) => { const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, dx = b.x - a.x, dy = b.y - a.y; return `M${a.x} ${a.y}Q${mx - dy * bend} ${my + dx * bend} ${b.x} ${b.y}`; };

export const TeamMapPage = () => {
  const data = useGet(['/tasks', '/users', '/clients']);
  const map = useMemo(() => data && build(...data), [data]);
  const [params, setParams] = useSearchParams();
  const pick = params.get('who');
  const [pay, setPay] = useState({});
  const stage = useRef();
  const node = map?.pos.get(pick);
  const choose = (id) => setParams(id ? { who: id } : {}, { replace: true });

  useEffect(() => {
    if (!map) return;
    let on = true;
    Promise.all(map.people.map(p => api.get(`/tasks/earnings/${p.id}`).then(l => [p.id, l.filter(t => t.status === 'done').reduce((s, t) => s + Number(t.earned || 0), 0)]).catch(() => [p.id, 0]))).then(e => on && setPay(Object.fromEntries(e)));
    return () => { on = false; };
  }, [map]);
  useEffect(() => { if (!stage.current) return;
    if (innerWidth > 768) stage.current.fit(true, node ? 370 : 0);
    else if (node) stage.current.centre(node.x, node.y); else stage.current.fit(true);
  }, [node]);

  if (!map) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const near = new Set(!node ? [] : node.kind === 'person' ? [node.id, ...node.brands.keys(), ...map.ties.filter(t => t.a === node.id || t.b === node.id).map(t => t.a === node.id ? t.b : t.a)] : [node.id, ...node.people]);
  const dim = (id) => node && !near.has(id) ? 'dim' : '';
  const done = node?.tasks?.filter(t => t.status === 'done') || [];
  const timed = done.filter(t => dueDay(t) && t.completed_at), onTime = timed.filter(t => String(t.completed_at).slice(0, 10) <= dueDay(t)).length;
  const mates = node?.kind === 'person' ? map.ties.filter(t => t.a === node.id || t.b === node.id).map(t => ({ who: map.pos.get(t.a === node.id ? t.b : t.a), shared: t.shared })) : [];

  return (
    <div className="map-page">
      <div className="map-title"><h1>Your team, <span className="marker">connected.</span></h1>
        <p>{plural(map.people.length, 'person', 'people')}, {plural(map.brands.length, 'brand')}. Tap anyone to follow their work.</p></div>
      <MapStage ref={stage} bounds={map.bounds} label="Map of team members and the brands they handle">
        <svg className="map-lines" aria-hidden="true"><defs>{map.links.map((l, i) => { const a = map.pos.get(l.source), b = map.pos.get(l.target); return <linearGradient key={i} id={`l${i}`} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={b.x} y2={b.y}><stop stopColor="#D4E800"/><stop offset="1" stopColor={b.color}/></linearGradient>; })}</defs>
          {map.people.map((p, i) => <path key={p.id} d={curve({ x: 0, y: 0 }, p, .08)} className={`line-hub ${node ? 'dim' : ''}`} pathLength="1" style={{ '--i': i }}/>)}
          {map.ties.map(t => <path key={t.a + t.b} d={curve(map.pos.get(t.a), map.pos.get(t.b), -.22)} className={`line-tie ${node && (t.a === node.id || t.b === node.id) ? 'on' : node ? 'dim' : ''}`}/>)}
          {map.links.map((l, i) => { const a = map.pos.get(l.source), b = map.pos.get(l.target), off = node && node.id !== l.source && node.id !== l.target, d = curve(a, b); return (
            <g key={i} className={off ? 'dim' : ''}><path d={d} stroke={`url(#l${i})`} strokeWidth={Math.min(11, 2 + l.n * 1.1)} className="line-work" pathLength="1" style={{ '--i': i }}/>
              {l.live > 0 && <path d={d} className="line-flow"/>}</g>); })}
        </svg>
        <div className={`map-hub ${node ? 'dim' : ''}`} style={{ left: 0, top: 0 }}><Art id="knot" size={150} small/><b>Filmelo</b></div>
        {map.people.map((p, i) => { const d = p.tasks.filter(t => t.status === 'done').length, n = p.tasks.length; return (
          <button key={p.id} className={`map-person ${dim(p.id)} ${pick === p.id ? 'on' : ''}`} style={{ left: p.x, top: p.y, '--i': i }} onClick={() => choose(pick === p.id ? null : p.id)} aria-pressed={pick === p.id}
            aria-label={`${p.name}: ${d} of ${n} tasks done, ${plural(p.brands.size, 'brand')}`}>
            <span className="orb"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46"/><circle cx="50" cy="50" r="46" pathLength="1" strokeDasharray={`${n ? d / n : 0} 1`} className="orb-done"/></svg>{p.initials}</span>
            <b>{p.name}</b><small>{fmtCurrency(pay[p.id] || 0)} earned</small>
          </button>); })}
        {map.brands.map((b, i) => (
          <button key={b.id} className={`map-brand ${dim(b.id)} ${pick === b.id ? 'on' : ''}`} style={{ left: b.x, top: b.y, '--i': i, '--c': b.color }} onClick={() => choose(pick === b.id ? null : b.id)} aria-pressed={pick === b.id} aria-label={`${b.name}: ${plural(b.count, 'task')}`}>
            <span className="halo"><Art id={b.art} size={104} small/></span><b>{b.name}</b>
          </button>))}
      </MapStage>

      {node && (
        <aside className="map-panel" key={node.id} data-morph-root>
          <button className="modal-close" onClick={() => choose(null)} aria-label="Close"><X size={18}/></button>
          {node.kind === 'person' ? <>
            <span className="orb big">{node.initials}</span><h2>{node.name}</h2>
            <div className="panel-stats">
              <div className="hot"><b><Roll value={fmtCurrency(pay[node.id] || 0)}/></b><span>Earned</span></div>
              <div><b><Roll value={done.length}/></b><span>Finished</span></div>
              <div><b><Roll value={node.tasks.length - done.length}/></b><span>Open</span></div>
              <div><b><Roll value={timed.length ? `${Math.round(onTime / timed.length * 100)}%` : '—'}/></b><span>On time</span></div>
            </div>
            <h3>Brands</h3>
            {node.brands.size === 0 && <p>No brand work yet.</p>}
            {[...node.brands].sort((a, b) => b[1] - a[1]).map(([id, n]) => { const b = map.pos.get(id), top = Math.max(...node.brands.values()); return (
              <button key={id} className="panel-row" onClick={() => choose(id)}><Art id={b.art} size={40} small float={false}/><span>{b.name}<i style={{ '--w': n / top, background: b.color }}/></span><em>{plural(n, 'task')}</em></button>); })}
            {mates.length > 0 && <><h3>Works alongside</h3>{mates.map(m => <button key={m.who.id} className="panel-row" onClick={() => choose(m.who.id)}><span className="orb tiny">{m.who.initials}</span><span>{m.who.name}</span><em>{plural(m.shared.length, 'shared brand')}</em></button>)}</>}
          </> : <>
            <span data-morph><Art id={node.art} size={150}/></span><h2>{node.name}</h2>
            <h3>Who handles it</h3>
            {[...node.people].map(id => map.pos.get(id)).map(p => <button key={p.id} className="panel-row" onClick={() => choose(p.id)}><span className="orb tiny">{p.initials}</span><span>{p.name}</span><em>{plural(p.brands.get(node.id), 'task')}</em></button>)}
            {node.clientId && <Link className="btn btn-primary" to={`/admin/brand-map?brand=${node.clientId}`}>Open brand map <ArrowRight size={16}/></Link>}
          </>}
        </aside>
      )}
    </div>
  );
};
