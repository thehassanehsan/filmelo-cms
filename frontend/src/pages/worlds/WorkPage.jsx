import { Suspense, lazy, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useFeed } from '../../lib/look';
import { Explore } from '../feed/Explore';
import { useGet } from '../../lib/useGet';
import { ChevronDown, Plugs, Search, Sliders, X } from '../../lib/icons';
import { KINDS, kindStyle } from '../../lib/kinds';
import { usd } from '../../lib/brandfacts';
import { daysText, nextDay } from '../../lib/posting';
import { prettyDay, today } from '../../lib/tasks';
import { many } from '../../lib/worldData';
import { homePath, worlds } from '../../lib/worlds';
import { ActiveSwitch, ChooseActive, useActive } from '../../components/ActiveOnly';
import { BrandBar } from '../../components/BrandBar';
import { BrandFace } from '../../components/BrandFace';
import { big } from '../../components/PostLine';
import { PrivateTag } from '../../components/ui';
import { Wait } from '../../components/WorkBits';

const BrandPeek = lazy(() => import('../BrandPage').then(m => ({ default: m.BrandPeek })));
const LINK = { today: 'done', tasks: 'tasks', planner: 'due', posting: 'posting', posted: 'posted', projects: 'projects', deliverables: 'files', trello: 'trello', drive: 'files', 'brand-map': 'map', clients: 'details', archive: 'more' };
const FIRST = ['tasks', 'trello', 'posted', 'posting'], MAIN = ['month', 'posted', 'posting'];

// Work: every brand is a column, and everything you can open is a card in it
export const WorkPage = () => useFeed() ? <Explore/> : <ClassicWork/>;
const ClassicWork = () => {
  const { user } = useAuth(), admin = user.role === 'admin', got = useGet(['/brands', '/brands/progress', '/posting/coming', '/board']), [q, setQ] = useState(null), [active, setActive] = useActive(), [choose, setChoose] = useState(false), [more, setMore] = useState(false), [params, setParams] = useSearchParams(), board = useRef();
  if (!got) return <Wait/>;
  const [all, month, coming, { lists }] = got, find = (q || '').trim().toLowerCase(), at = params.get('brand'), see = params.get('see');
  const list = all.filter(b => (!active || b.active) && b.name.toLowerCase().includes(find)).sort((a, b) => b.active - a.active || !!b.flag - !!a.flag || a.name.localeCompare(b.name));
  const show = (brand, what) => setParams(brand ? { brand, see: what } : {}, { replace: true, preventScrollReset: true });
  const tiles = (b) => {
    const p = month.find(x => x.brand_id === b.id), c = coming.find(x => x.brand_id === b.id), next = c?.date || (b.active && nextDay(b.posting_days)), n = lists.find(l => l.brand?.id === b.id)?.cards.length || 0;
    return [
      ['month', 'Videos', p?.total ? `${p.edited} of ${p.total} edited` : 'None listed this month', <BrandBar p={p}/>],
      ['trello', 'Cards', n ? `${many(n, 'card')} on the board` : 'No cards yet'],
      ['posting', 'Posting', next ? `${next === today() ? 'Today' : prettyDay(next, { weekday: 'long' })}${c ? c.ready ? ', video ready' : ', no video ready yet' : ''}` : daysText(b.posting_days), null, c && !c.ready],
      ...(b.linked ? [['posted', 'Posted', p?.videos ? `${many(p.videos, 'video')} this month` : p?.last ? 'No videos yet this month' : 'Nothing yet']] : []),
      ...(b.posted || b.followers ? [['numbers', 'Numbers', [b.posted?.views ? `${big(b.posted.views)} views` : null, b.followers ? `${big(b.followers)} followers` : null].filter(Boolean).join(', ') || 'Followers and views']] : []),
      ...(b.ads ? [['ads', 'Ads', b.ads.active?.length ? `${many(b.ads.active.length, 'ad')} live, ${usd(b.ads.spentMonth)} spent` : b.ads.spentMonth ? `${usd(b.ads.spentMonth)} spent this month` : 'Nothing live']] : []),
      ['details', 'Details', [b.industry, b.deliver].filter(Boolean).join(', ') || 'Name, contact, team'],
    ];
  };
  const go = (id) => { const el = document.getElementById(`brand-${id}`), b = board.current; b.scrollTo({ left: el.offsetLeft - b.offsetLeft - (b.clientWidth - el.offsetWidth) / (innerWidth < 769 ? 2 : 1e9), behavior: 'smooth' }); };
  const key = (p) => p.to.split('/').pop(), pages = worlds(user.role, user.is_super)[0].pages, links = [...FIRST.map(k => pages.find(p => key(p) === k)).filter(Boolean), ...(more ? pages.filter(p => !FIRST.includes(key(p))) : [])];
  return (
    <div className="kb-page">
      {user.is_super && !all.some(b => b.linked) && <Link to="/admin/orion" className="card orion-hint"><Plugs size={30}/><div><b>Connect ORION</b><small>Trello progress, Instagram posts and ads appear on every brand.</small></div></Link>}
      <div className="kb-top"><h1>Work</h1><ActiveSwitch on={active} set={setActive} active={all.filter(b => b.active).length} all={all.length}/>
        <div className="kb-more"><button className="task-find" onClick={() => setQ(q === null ? '' : null)} aria-label={q === null ? 'Find a brand' : 'Stop searching'}>{q === null ? <Search size={20}/> : <X size={20}/>}</button>{admin && <button className="task-find" onClick={() => setChoose(true)} aria-label="Choose active clients" title="Choose active clients"><Sliders size={20}/></button>}</div>
        {q !== null && <div className="search-bar"><Search size={16}/><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Find a brand" aria-label="Find a brand"/></div>}</div>
      <nav className="work-links" aria-label="Work pages">{links.map(p => { const k = LINK[key(p)]; return <Link key={p.to} to={p.to} style={kindStyle(k)}><i><p.icon size={21}/></i>{p.label}</Link>; })}<button aria-expanded={more} onClick={() => setMore(!more)}>{more ? 'Less' : 'More'} <ChevronDown size={16}/></button></nav>
      {!list.length ? <div className="card"><p>{!all.length ? admin ? 'Brands appear here as soon as you add a client.' : 'Brands appear here once you have work for one.' : find ? 'No brand has that name.' : 'No client is marked active.'}</p></div> :
      <div className="kb brands-kb" ref={board}>{list.map((b, i) => (
        <section key={b.id} id={`brand-${b.id}`} className={`kl ${b.active ? '' : 'rest'}`} aria-label={b.name} style={{ '--b': b.color || 'var(--text4)', '--i': Math.min(i, 8) }}>
          <header><BrandFace brand={b} size={54}/><div><Link to={`${homePath(user.role)}/brands/${b.id}`}>{b.name}</Link><small>{!b.active ? 'Resting' : b.flag ? <em className="need">Needs you</em> : b.industry || 'Brand'}</small></div><PrivateTag on={b.is_private}/></header>
          {(ts => <><div className="kl-cards">{ts.filter(t => MAIN.includes(t[0])).sort((x, y) => MAIN.indexOf(x[0]) - MAIN.indexOf(y[0])).map(([k, label, words, extra, hot]) => { const { icon: Icon } = KINDS[k]; return <button key={k} className={`tile ${hot ? 'hot' : ''}`} data-k={k} style={kindStyle(k)} onClick={() => show(b.id, k)}><Icon size={34}/><span><b>{label}</b><small>{words}</small></span>{extra}</button>; })}</div>
            <div className="kl-small">{ts.filter(t => !MAIN.includes(t[0])).map(([k, label, words]) => { const { icon: Icon } = KINDS[k]; return <button key={k} data-k={k} style={kindStyle(k)} title={words} onClick={() => show(b.id, k)}><i><Icon size={22}/></i>{label}</button>; })}</div></>)(tiles(b))}
        </section>))}</div>}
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
