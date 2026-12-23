import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useGet } from '../../lib/useGet';
import { useWorkspace } from '../../context/WorkspaceContext';
import { Plus, Search, Sliders } from '../../lib/icons';
import { homePath } from '../../lib/worlds';
import { monthWords } from '../../lib/steps';
import { ActiveSwitch, ChooseActive, useActive } from '../../components/ActiveOnly';
import { BrandBar } from '../../components/BrandBar';
import { BrandFace } from '../../components/BrandFace';
import { PrivateTag, Spinner } from '../../components/ui';

// Every brand as a profile to open
export const Explore = () => {
  const { user } = useAuth(), base = homePath(user.role), got = useGet(['/brands', '/brands/progress']), { setPanel } = useWorkspace(), [q, setQ] = useState(''), [active, setActive] = useActive(), [choose, setChoose] = useState(false);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const [all, month] = got, find = q.trim().toLowerCase(), list = all.filter(b => (!active || b.active || find) && b.name.toLowerCase().includes(find)).sort((a, b) => b.active - a.active || a.name.localeCompare(b.name));
  return <div className="ig-explore"><div className="search-bar"><Search size={19}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search brands" aria-label="Search brands"/></div>
    <div className="ig-explore-top"><ActiveSwitch on={active} set={setActive} active={all.filter(b => b.active).length} all={all.length}/>{user.role === 'admin' && <span><button className="ig-btn" onClick={() => setChoose(true)} aria-label="Choose active clients" title="Choose active clients"><Sliders size={19}/></button><button className="ig-btn main" onClick={() => setPanel({ create: { kind: 'brand' } })}><Plus size={17} strokeWidth={3}/> Brand</button></span>}</div>
    {list.length ? <div className="ig-brands">{list.map(b => { const p = month.find(m => m.brand_id === b.id); return <Link key={b.id} to={`${base}/brands/${b.id}`} className={b.active ? '' : 'rest'}><BrandFace brand={b} size={84}/><b>{b.name}<PrivateTag on={b.is_private}/></b><small>{p?.total ? monthWords(p) : b.industry || 'Brand'}</small><BrandBar p={p}/>{b.flag && <em>Needs you</em>}</Link>; })}</div> : <p className="ig-none">{find ? 'No brand has that name.' : 'No brands here yet.'}</p>}
    {choose && <ChooseActive brands={all} onClose={() => setChoose(false)}/>}</div>;
};
