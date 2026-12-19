import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useGet } from '../../lib/useGet';
import { useTasks } from '../../lib/useTasks';
import { Search } from '../../lib/icons';
import { homePath, worlds } from '../../lib/worlds';
import { ActiveSwitch, ChooseActive, useActive } from '../../components/ActiveOnly';
import { BrandBar } from '../../components/BrandBar';
import { BrandFace } from '../../components/BrandFace';
import { PrivateTag, Spinner } from '../../components/ui';

// Every brand as a profile to open, with the other work pages one tap above
export const Explore = () => {
  const { user } = useAuth(), base = homePath(user.role), got = useGet(['/brands', '/brands/progress']), { tasks } = useTasks(), [q, setQ] = useState(''), [active, setActive] = useActive(), [choose, setChoose] = useState(false);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const [all, month] = got, find = q.trim().toLowerCase(), list = all.filter(b => (!active || b.active || find) && b.name.toLowerCase().includes(find)).sort((a, b) => b.active - a.active || a.name.localeCompare(b.name)), pages = worlds(user.role, user.is_super)[0].pages;
  return <div className="ig-explore"><div className="search-bar"><Search size={19}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Search brands" aria-label="Search brands"/></div>
    <nav className="ig-chips" aria-label="Work pages">{pages.map(p => <Link key={p.to} to={p.to}><p.icon size={18}/>{p.label}</Link>)}</nav>
    <div className="ig-explore-top"><ActiveSwitch on={active} set={setActive} active={all.filter(b => b.active).length} all={all.length}/>{user.role === 'admin' && <button className="ig-btn" onClick={() => setChoose(true)}>Choose active</button>}</div>
    {list.length ? <div className="ig-brands">{list.map(b => { const p = month.find(m => m.brand_id === b.id), nobody = tasks.filter(t => t.client_id === b.client_id && t.status !== 'done' && !t.assigned_to).length; return <Link key={b.id} to={`${base}/brands/${b.id}`} className={b.active ? '' : 'rest'}><BrandFace brand={b} size={84}/><b>{b.name}<PrivateTag on={b.is_private}/></b><small>{p?.total ? `${p.edited} of ${p.total} edited` : b.industry || 'Brand'}</small><BrandBar p={p}/>{(b.flag || nobody > 0) && <em>{b.flag ? 'Needs you' : `${nobody} to assign`}</em>}</Link>; })}</div> : <p className="ig-none">{find ? 'No brand has that name.' : 'No brands here yet.'}</p>}
    {choose && <ChooseActive brands={all} onClose={() => setChoose(false)}/>}</div>;
};
