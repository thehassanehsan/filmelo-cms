import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, X } from '../../lib/icons';
import { api } from '../../utils/api';
import { artUrl } from '../../lib/art';
import { buildTown } from '../../lib/town';
import { many, useWorld } from '../../lib/worldData';
import { MapStage } from '../../components/MapStage';
import { Town, useNarrow } from '../../components/Town';
import { Meter } from '../../components/Fold';
import { isOpen } from '../../components/TaskLine';
import { Avatar, Spinner, fmtCurrency } from '../../components/ui';

export const TeamMapPage = () => {
  const w = useWorld(), narrow = useNarrow();
  const t = useMemo(() => w && buildTown(w, narrow), [w?.tasks, w?.brands, w?.users, w?.clients, narrow]); // eslint-disable-line react-hooks/exhaustive-deps
  const [params, setParams] = useSearchParams(), pick = params.get('who'), [pay, setPay] = useState(null), stage = useRef();
  const node = t?.pos.get(pick), choose = (id) => setParams(id ? { who: id } : {}, { replace: true });
  useEffect(() => { setPay(null); if (node?.kind !== 'person') return undefined; let on = true; api.get(`/tasks/earnings/${node.id}`).then(l => on && setPay(l.filter(x => x.status === 'done').reduce((s, x) => s + Number(x.earned || 0), 0))).catch(() => {}); return () => { on = false; }; }, [node?.id, node?.kind]);
  useEffect(() => { if (!stage.current) return; if (!narrow) stage.current.fit(true, node ? 370 : 0); else if (node) stage.current.centre(node.x, node.y); else stage.current.fit(true); }, [node, narrow]);
  if (!t) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <div className="map-page">
      <div className="map-title"><h1>Team map</h1><p>{node ? 'The lit streets show who works where.' : 'Tap a person or a building.'}</p></div>
      <MapStage ref={stage} bounds={t.bounds} label="Map of the team and the brands they work on"><Town t={t} pick={pick} onPick={choose}/></MapStage>
      {node && node.kind !== 'hq' && <aside className="map-panel" key={node.id}>
        <button className="modal-close" onClick={() => choose(null)} aria-label="Close"><X size={18}/></button>
        {node.kind === 'person' ? <>
          <div className="who-head small"><Avatar initials={node.initials} size="xl"/><div><h2>{node.name}</h2><p>{many(node.open.length, 'open task')}{pay != null ? ` · ${fmtCurrency(pay)} earned` : ''}</p></div></div>
          {node.on.size === 0 && <p className="quiet">No brand work yet.</p>}
          {[...node.on].sort((a, b) => b[1] - a[1]).map(([id]) => { const b = t.pos.get(id), l = node.list.filter(x => x.client_name === b.name); return <button key={id} className="line" onClick={() => choose(id)}><img src={artUrl(b.art, true)} alt="" width="44" height="44"/><span className="line-text"><b>{b.name}</b></span><Meter done={l.filter(x => !isOpen(x)).length} total={l.length}/></button>; })}
          <Link className="btn btn-primary" to={`/admin/crew/${node.id}`}>Open their page <ArrowRight size={16}/></Link>
        </> : <>
          <div className="who-head small"><img src={artUrl(node.art, true)} alt="" width="76" height="76"/><div><h2>{node.name}</h2><p>{many(node.open, 'open task')}</p></div></div>
          {node.people.size === 0 && <p className="quiet">Nobody works on this brand yet.</p>}
          {[...node.people].map(id => t.pos.get(id)).filter(Boolean).map(p => <button key={p.id} className="line" onClick={() => choose(p.id)}><Avatar initials={p.initials} size="md"/><span className="line-text"><b>{p.name}</b><small>{p.list.filter(x => x.client_name === node.name && isOpen(x)).length} open here</small></span></button>)}
          <Link className="btn btn-primary" to={node.clientId ? `/admin/work/${node.clientId}` : '/admin/brands'}>Open this client <ArrowRight size={16}/></Link>
          {node.clientId && <Link className="btn btn-secondary" to={`/admin/brand-map?brand=${node.clientId}`}>Walk its streets</Link>}
        </>}
      </aside>}
    </div>
  );
};
