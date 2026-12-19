import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, X } from '../../lib/icons';
import { artFor, artUrl } from '../../lib/art';
import { paint } from '../../lib/town';
import { many, useWorld } from '../../lib/worldData';
import { MapStage } from '../../components/MapStage';
import { useNarrow } from '../../components/Town';
import { Stage } from '../../components/Fold';
import { dueWords } from '../../components/TaskLine';
import { Spinner } from '../../components/ui';

const PW = 98, PH = 92, PER = 4, BW = PW * PER + 36, HEAD = 76, STREET = 78;
const FILE = { final: 'done', review: 'review', revision: 'in_progress', draft: 'todo' };

// One brand as a neighbourhood: a project is a block, every video is a house that gets built
const House = ({ x, y, state, color, n }) => {
  const w = 68, h = 58, a = x - w / 2, b = y - h / 2;
  return <g>
    <rect x={x - PW / 2 + 5} y={y - PH / 2 + 5} width={PW - 10} height={PH - 10} rx="6" className="t-yard"/>
    {state === 'todo' ? <rect x={a} y={b} width={w} height={h} className="t-plot"/> : <>
      <rect x={a + 7} y={b + 7} width={w} height={h} className="t-shade"/><rect x={a} y={b} width={w} height={h} fill={state === 'in_progress' ? 'url(#build)' : color} className="t-line"/>
      {state !== 'in_progress' && <><rect x={a} y={y} width={w} height={h / 2} className="t-dark"/><path d={`M${a} ${y}H${a + w}`} className="t-ridge"/></>}
      {state === 'review' && <rect x={a} y={b} width={w} height={h} className="t-wait"/>}</>}
    {state === 'done' ? <path d={`M${x - 13} ${y}l9 9 18 -19`} className="t-tick"/> : <text x={x} y={y + 8} textAnchor="middle" className={`t-num ${state}`}>{n}</text>}
  </g>;
};

export const BrandMapPage = () => {
  const w = useWorld(), narrow = useNarrow(), [params, setParams] = useSearchParams(), [at, setAt] = useState(null);
  const ranked = useMemo(() => w ? w.clients.map(c => ({ ...c, n: w.projects.filter(p => p.client_id === c.id).length })).sort((a, b) => b.n - a.n) : [], [w?.clients, w?.projects]); // eslint-disable-line react-hooks/exhaustive-deps
  const brand = ranked.find(c => c.id === params.get('brand')) || ranked[0];
  const map = useMemo(() => {
    if (!brand) return null;
    const blocks = w.projects.filter(p => p.client_id === brand.id).map(p => ({ id: p.id, title: p.title, items: [
      ...w.files.filter(f => f.project_id === p.id).map(f => ({ id: f.id, title: f.title, state: FILE[f.status] || 'todo', to: '/admin/deliverables', who: 'File' })),
      ...p.list.map(t => ({ id: t.id, title: t.title, state: t.status, to: `/admin/tasks?task=${t.id}`, who: t.assignee_name || 'Nobody yet', due: dueWords(t) })) ] }));
    const loose = w.files.filter(f => f.client_id === brand.id && !f.project_id);
    if (loose.length) blocks.push({ id: 'loose', title: 'Other files', items: loose.map(f => ({ id: f.id, title: f.title, state: FILE[f.status] || 'todo', to: '/admin/deliverables', who: 'File' })) });
    const cols = narrow ? 1 : Math.min(3, Math.max(1, blocks.length)), tall = Array(cols).fill(0);
    for (const b of blocks) { const c = tall.indexOf(Math.min(...tall)); b.rows = Math.max(1, Math.ceil(b.items.length / PER)); b.h = HEAD + b.rows * PH + 18; b.x = (c - (cols - 1) / 2) * (BW + STREET); b.y = tall[c]; tall[c] += b.h + STREET; }
    const H = Math.max(...tall, 300) - STREET;
    for (const b of blocks) { b.y -= H / 2; b.items.forEach((i, n) => { i.n = n + 1; i.x = b.x - BW / 2 + 18 + PW * (n % PER) + PW / 2; i.y = b.y + HEAD + PH * Math.floor(n / PER) + PH / 2; }); }
    return { blocks, cols, bounds: { w: cols * (BW + STREET), h: H + STREET, tall: narrow } };
  }, [brand, w?.projects, w?.files, narrow]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!w) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  if (!brand) return <div className="map-page"><div className="map-title"><h1>No brands yet</h1><p>Add a client and their streets appear here.</p></div></div>;
  const color = paint({ name: brand.company_name, color: brand.color }), all = map.blocks.flatMap(b => b.items), W = map.bounds.w + 2400, H = map.bounds.h + 2400;
  const streets = Array.from({ length: map.cols + 1 }, (_, i) => (i - map.cols / 2) * (BW + STREET));
  return (
    <div className="map-page brand-map">
      <div className="map-title"><h1>{brand.company_name}</h1><p>{all.length ? `${all.filter(i => i.state === 'done').length} of ${all.length} finished. Tap a house.` : many(map.blocks.length, 'project')}</p></div>
      <MapStage bounds={map.bounds} key={brand.id + narrow} label={`Map of every project for ${brand.company_name}`}>
        <svg className="town" viewBox={`${-W / 2} ${-H / 2} ${W} ${H}`} style={{ width: W, height: H, left: -W / 2, top: -H / 2 }} aria-hidden="true">
          <defs><pattern id="build" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="14" height="14" fill="#FFD21F"/><rect width="7" height="14" fill="#0B0D12"/></pattern></defs>
          <rect x={-W / 2} y={-H / 2} width={W} height={H} className="t-road"/>{streets.map(x => <path key={x} d={`M${x} ${-H / 2}V${H / 2}`} className="t-mark"/>)}
          {map.blocks.map(b => <g key={b.id}><rect x={b.x - BW / 2} y={b.y} width={BW} height={b.h} rx="14" className="t-walk"/><rect x={b.x - BW / 2 + 8} y={b.y + 8} width={BW - 16} height={b.h - 16} rx="8" className="t-lot"/>{b.items.map(i => <House key={i.id} {...i} color={color}/>)}</g>)}
        </svg>
        {map.blocks.map(b => <div key={b.id} className="block-sign" style={{ left: b.x - BW / 2 + 20, top: b.y + 16, width: BW - 40, '--c': color }}><b>{b.title}</b><span>{b.items.length ? `${b.items.filter(i => i.state === 'done').length}/${b.items.length}` : 'Empty'}</span></div>)}
        {all.map(i => <button key={i.id} className={`house-tap ${at?.id === i.id ? 'on' : ''}`} style={{ left: i.x, top: i.y, width: PW - 8, height: PH - 8 }} onClick={() => setAt(i)} aria-label={i.title}/>)}
      </MapStage>
      <div className="brand-dock" role="group" aria-label="Choose a brand">{ranked.map(c => <button key={c.id} aria-pressed={c.id === brand.id} onClick={() => { setAt(null); setParams({ brand: c.id }, { replace: true }); }}><img src={artUrl(artFor(c), true)} alt="" width="38" height="38"/><span>{c.company_name}</span></button>)}</div>
      {at && <aside className="house-card" key={at.id}><button className="modal-close" onClick={() => setAt(null)} aria-label="Close"><X size={18}/></button><b>{at.title}</b><p>{[at.who, at.due].filter(Boolean).join(' · ')}</p><Stage status={at.state}/><Link to={at.to} className="btn btn-primary btn-sm">Open <ArrowRight size={15}/></Link></aside>}
      {map.blocks.length === 0 && <div className="map-empty">No projects yet. <Link to="/admin/projects">Start the first one</Link></div>}
    </div>
  );
};
