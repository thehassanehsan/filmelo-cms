import { Suspense, lazy, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useFeed } from '../../lib/look';
import { Explore } from '../feed/Explore';
import { useGet } from '../../lib/useGet';
import { Plugs, Plus, Search, Sliders, X } from '../../lib/icons';
import { artFor, artUrl } from '../../lib/art';
import { onColor } from '../../lib/color';
import { STEPS, countOf, monthWords } from '../../lib/steps';
import { daysText, nextDay } from '../../lib/posting';
import { prettyDay, today } from '../../lib/tasks';
import { homePath } from '../../lib/worlds';
import { ActiveSwitch, ChooseActive, useActive } from '../../components/ActiveOnly';
import { BrandBar } from '../../components/BrandBar';
import { BrandFace } from '../../components/BrandFace';
import { PrivateTag } from '../../components/ui';
import { Wait } from '../../components/WorkBits';

const BrandPeek = lazy(() => import('../BrandPage').then(m => ({ default: m.BrandPeek })));

// Every brand is one calm card: its videos, and its next post
export const WorkPage = () => useFeed() ? <Explore/> : <ClassicWork/>;
const ClassicWork = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), admin = user.role === 'admin', got = useGet(['/brands', '/brands/progress', '/posting/coming']), [q, setQ] = useState(null), [active, setActive] = useActive(), [choose, setChoose] = useState(false), [params, setParams] = useSearchParams();
  if (!got) return <Wait/>;
  const [all, month, coming] = got, find = (q || '').trim().toLowerCase(), at = params.get('brand'), see = params.get('see');
  const list = all.filter(b => (!active || b.active) && b.name.toLowerCase().includes(find)).sort((a, b) => b.active - a.active || !!b.flag - !!a.flag || a.name.localeCompare(b.name));
  const show = (brand, what) => setParams(brand ? { brand, see: what } : {}, { replace: true, preventScrollReset: true });
  // Two facts for each brand: how its videos are going, and when it posts next
  const post = (b) => { const c = coming.find(x => x.brand_id === b.id), next = c?.date || (b.active && nextDay(b.posting_days)); return { c, day: !next ? daysText(b.posting_days) : next === today() ? 'Today' : prettyDay(next, { weekday: 'long' }) }; };
  return (
    <div className="kb-page">
      {user.is_super && !all.some(b => b.linked) && <Link to="/admin/orion" className="card orion-hint"><Plugs size={30}/><div><b>Connect ORION</b><small>Trello progress and Instagram posts appear on every brand.</small></div></Link>}
      <div className="kb-top"><ActiveSwitch on={active} set={setActive} active={all.filter(b => b.active).length} all={all.length}/>
        <div className="kb-more"><button className="task-find" onClick={() => setQ(q === null ? '' : null)} aria-label={q === null ? 'Find a brand' : 'Stop searching'}>{q === null ? <Search size={20}/> : <X size={20}/>}</button>{admin && <button className="task-find" onClick={() => setPanel({ create: { kind: 'brand' } })} aria-label="Add a brand" title="Add a brand"><Plus size={22} strokeWidth={3}/></button>}{admin && <button className="task-find" onClick={() => setChoose(true)} aria-label="Choose active clients" title="Choose active clients"><Sliders size={20}/></button>}</div>
        {q !== null && <div className="search-bar"><Search size={16}/><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Find a brand" aria-label="Find a brand"/></div>}</div>
      {!list.length ? <div className="card"><p>{!all.length ? admin ? 'Brands appear here as soon as you add a client.' : 'Brands appear here once you have work for one.' : find ? 'No brand has that name.' : 'No client is marked active.'}</p></div> :
      <div className="bcards">{list.map(b => { const p = month.find(x => x.brand_id === b.id), { c, day } = post(b), n = p && countOf(p), said = p && STEPS.slice(0, 3).filter(x => n[x.id]).map(x => `${n[x.id]} ${x.label.toLowerCase()}`).join(', '); return (
        <section key={b.id} id={`brand-${b.id}`} className={`bcard ${b.active ? '' : 'rest'}`} aria-label={b.name} style={{ '--b': b.color || '#3A4254', '--on-b': onColor(b.color || '#3A4254') }}>
          <Link className="bcard-top" to={`${homePath(user.role)}/brands/${b.id}`}><img className="bcard-art" src={artUrl(artFor(b))} alt="" loading="lazy" draggable="false"/><BrandFace brand={b} size={56}/><span><b>{b.name}</b><small>{!b.active ? 'Resting' : b.flag ? <em className="need">Needs you</em> : b.industry || 'Brand'}</small></span><PrivateTag on={b.is_private}/></Link>
          <button data-k="month" onClick={() => show(b.id, 'month')}><small>Videos</small><b>{monthWords(p)}</b>{said && <span>{said}</span>}<BrandBar p={p}/></button>
          <button data-k="posting" onClick={() => show(b.id, 'posting')}><small>Next post</small><b>{day}</b>{c && <span className={c.ready ? 'yes' : 'no'}>{c.ready ? 'Video ready' : 'No video yet'}</span>}</button>
        </section>); })}</div>}
      {at && <Suspense fallback={null}><BrandPeek key={at} id={at} at={see} onAt={k => show(at, k)} onClose={() => show(null)}/></Suspense>}
      {choose && <ChooseActive brands={all} onClose={() => setChoose(false)}/>}
    </div>
  );
};

// Old addresses still land in the right place
export const BrandsMoved = () => { const { user } = useAuth(), { search } = useLocation(); return <Navigate replace to={`${homePath(user.role)}/work${search}`}/>; };
export const ClientFile = () => {
  const { id } = useParams(), got = useGet(['/brands']);
  if (!got) return <Wait/>;
  const b = got[0].find(x => x.client_id === id); return <Navigate replace to={b ? `/admin/brands/${b.id}?open=details` : '/admin/work'}/>;
};
