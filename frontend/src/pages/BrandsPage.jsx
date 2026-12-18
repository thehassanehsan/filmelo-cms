import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGet } from '../lib/useGet';
import { Plugs, Search } from '../lib/icons';
import { daysText, nextDay } from '../lib/posting';
import { prettyDay, today } from '../lib/tasks';
import { homePath } from '../components/Sidebar';
import { BrandFace, Pace } from '../components/BrandFace';
import { PrivateTag, Spinner } from '../components/ui';

export const monthGone = () => { const d = new Date(); return d.getDate() / new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); };
export const usd = (n) => `$${Math.round(n || 0).toLocaleString('en-US')}`;

export const BrandsPage = () => {
  const { user } = useAuth(), got = useGet(['/brands']), [q, setQ] = useState('');
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const all = got[0], list = all.filter(b => b.name.toLowerCase().includes(q.toLowerCase())).sort((a, b) => b.active - a.active || !!b.flag - !!a.flag || a.name.localeCompare(b.name)), gone = monthGone();
  return (
    <div className="brands">
      {user.is_super && !all.some(b => b.linked) && <Link to="/admin/orion" className="card orion-hint"><Plugs size={30}/><div><b>Connect ORION</b><small>Trello progress, Instagram posts and ads appear on every brand.</small></div></Link>}
      {all.length > 6 && <div className="search-bar"><Search size={16}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a brand" aria-label="Find a brand"/></div>}
      <div className="brand-grid">{list.map((b, i) => { const p = b.project, next = nextDay(b.posting_days); return (
        <Link key={b.id} to={`${homePath(user.role)}/brands/${b.id}`} className={`brand-card ${b.active ? '' : 'is-off'}`} style={{ '--i': Math.min(i, 10), '--c': b.color || undefined }}>
          <div className="brand-card-top"><BrandFace brand={b} size={64}/><div><h2>{b.name}</h2><p>{b.ig ? `@${b.ig}` : b.industry || 'Brand'}</p></div><PrivateTag on={b.is_private}/></div>
          <div className="brand-line"><span>{p?.total ? `${p.done} of ${p.total} pieces ready` : p ? 'No checklist this month' : 'No project yet'}</span><Pace value={p?.total ? p.done / p.total : 0} pace={p?.total ? gone : null} label="Work ready this month"/></div>
          {b.ads && <div className="brand-line"><span>{b.ads.budget ? `Ads ${usd(b.ads.spentMonth)} of ${usd(b.ads.budget)}` : b.ads.spentMonth ? `Ads ${usd(b.ads.spentMonth)}` : 'No ads running'}</span><Pace value={b.ads.budget ? b.ads.spentMonth / b.ads.budget : 0} pace={b.ads.budget ? gone : null} over={b.ads.budget && b.ads.spentMonth > b.ads.budget} label="Ad budget used"/></div>}
          <div className="brand-foot"><span>{daysText(b.posting_days)}</span>{b.flag ? <em className="need">Needs you</em> : b.ads?.active?.length ? <em className="live"><span className="pulse"/>{b.ads.active.length} {b.ads.active.length === 1 ? 'ad' : 'ads'} live</em> : next && b.active ? <em>{next === today() ? 'Posts today' : `Next ${prettyDay(next, { weekday: 'short' })}`}</em> : null}</div>
        </Link>); })}</div>
      {list.length === 0 && <div className="card"><p>{all.length ? 'No brand has that name.' : 'Brands appear here as soon as you add a client.'}</p></div>}
    </div>
  );
};
