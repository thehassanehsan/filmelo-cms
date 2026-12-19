import { useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { clientTree, clientsTree } from '../../lib/mind';
import { useWorld } from '../../lib/worldData';
import { BrandFace } from '../../components/BrandFace';
import { MindMap, useNarrow } from '../../components/MindMap';
import { Spinner } from '../../components/ui';

// Clients, their projects, and every video inside
export const BrandMapPage = () => {
  const w = useWorld(), narrow = useNarrow(), [params, setParams] = useSearchParams(), id = params.get('brand');
  const client = w?.clients.find(c => c.id === id), root = useMemo(() => w && (client ? clientTree(w, client) : clientsTree(w)), [w?.tasks, w?.projects, w?.files, w?.clients, w?.brands, id]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!root) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const start = Object.fromEntries(root.kids.filter((k, i) => client ? narrow ? i === 0 : i < 4 : narrow ? i === 0 : root.kids.length <= 12).map(k => [k.id, true]));
  const pick = (brand) => setParams(brand ? { brand } : {}, { replace: true });
  return (
    <div className="map-page mind-page">
      <div className="map-title"><h1>{client ? client.company_name : 'Brand map'}</h1><p>Tap a branch to grow it.</p></div>
      <div className="brand-dock" role="group" aria-label="Choose a brand"><button aria-pressed={!client} onClick={() => pick(null)}><span>All</span></button>{w.clients.map(c => <button key={c.id} aria-pressed={c.id === id} onClick={() => pick(c.id)}><BrandFace brand={w.brands.find(b => b.client_id === c.id) || { ...c, name: c.company_name }} size={34}/><span>{c.company_name}</span></button>)}</div>
      {root.kids.length ? <MindMap key={`${root.id}${narrow}`} root={root} start={start} label={client ? `Mind map of ${client.company_name}` : 'Mind map of every client'}/> : <div className="map-empty">{client ? <>No projects yet. <Link to="/admin/projects">Start the first one</Link></> : 'Clients appear here once you add one.'}</div>}
    </div>
  );
};
