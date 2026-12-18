import { useState } from 'react';
import { useGet } from '../lib/useGet';
import { WallPost, big } from '../components/WallPost';
import { Spinner, plural } from '../components/ui';

// Everything ORION has seen go live on Instagram, for every brand
export const VideosPage = () => {
  const got = useGet(['/brands/videos']), [brand, setBrand] = useState(null), [kind, setKind] = useState('All'), [n, setN] = useState(40);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const all = got[0], brands = [...new Set(all.map(p => p.brand))].sort();
  const list = all.filter(p => (!brand || p.brand === brand) && (kind === 'All' || (kind === 'Videos') === /reel|video/i.test(p.type)));
  return (
    <div className="videos">
      <div className="filters"><div className="seg-pill" role="group" aria-label="Type">{['All', 'Videos', 'Designs'].map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}</button>)}</div>
        <div className="chips"><button className={`btn btn-sm ${brand ? 'btn-secondary' : 'btn-primary'}`} onClick={() => setBrand(null)}>All brands</button>{brands.map(b => <button key={b} className={`btn btn-sm ${brand === b ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setBrand(brand === b ? null : b)}>{b}</button>)}</div></div>
      <p style={{ margin: '0 .3rem 1rem' }}>{plural(list.length, 'post')}{list.length ? `, ${big(list.reduce((s, p) => s + (p.views || 0), 0))} views` : ''}</p>
      {list.length ? <div className="wall">{list.slice(0, n).map(p => <WallPost key={p.brand_id + p.id} p={p}/>)}</div> : <div className="card"><p>Posts appear here once ORION has read Instagram.</p></div>}
      {list.length > n && <button className="btn btn-secondary" style={{ margin: '1.2rem auto 0', display: 'flex' }} onClick={() => setN(x => x + 40)}>Show more</button>}
    </div>
  );
};
