import { useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGet } from '../lib/useGet';
import { Briefcase, Broadcast, CalendarCheck, Film, Instagram, Plugs, Search, Sliders, Trello, TrendingUp, Videos } from '../lib/icons';
import { usd } from '../lib/brandfacts';
import { daysText, nextDay } from '../lib/posting';
import { prettyDay, today } from '../lib/tasks';
import { many } from '../lib/worldData';
import { homePath } from '../lib/worlds';
import { ActiveSwitch, ChooseActive, useActive } from '../components/ActiveOnly';
import { BrandBar, barWords } from '../components/BrandBar';
import { BrandFace } from '../components/BrandFace';
import { big } from '../components/PostLine';
import { PrivateTag, Spinner } from '../components/ui';
import { BrandPeek } from './BrandPage';

// Every brand is a column, and everything you can look at is a card in it
export const BrandsPage = () => {
  const { user } = useAuth(), admin = user.role === 'admin', got = useGet(['/brands', '/brands/progress', '/posting/coming', '/board', '/projects']), [q, setQ] = useState(''), [active, setActive] = useActive(), [choose, setChoose] = useState(false), [params, setParams] = useSearchParams(), board = useRef();
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const [all, month, coming, { lists }, projects] = got, find = q.trim().toLowerCase(), at = params.get('brand'), see = params.get('see');
  const list = all.filter(b => (!active || b.active) && b.name.toLowerCase().includes(find)).sort((a, b) => b.active - a.active || !!b.flag - !!a.flag || a.name.localeCompare(b.name));
  const show = (brand, what) => setParams(brand ? { brand, see: what } : {}, { replace: true, preventScrollReset: true });
  const tiles = (b) => {
    const p = month.find(x => x.brand_id === b.id), c = coming.find(x => x.brand_id === b.id), next = c?.date || (b.active && nextDay(b.posting_days)), n = lists.find(l => l.brand?.id === b.id)?.cards.length || 0, ps = projects.filter(x => x.client_id === b.client_id && x.status !== 'completed').length;
    return [
      ['month', 'Videos', Film, barWords(p), <BrandBar p={p}/>],
      ['posting', 'Posting plan', CalendarCheck, next ? `${next === today() ? 'Today' : prettyDay(next, { weekday: 'long' })}${c ? c.ready ? ', video ready' : ', no video ready yet' : ''}` : daysText(b.posting_days), null, c && !c.ready],
      ...(b.linked ? [['posted', 'Posted', Videos, p?.posts || b.posted?.total ? `${many(p?.posts || b.posted.total, 'post')} this month` : 'Nothing yet this month']] : []),
      ...(b.posted || b.followers ? [['numbers', 'Numbers', TrendingUp, [b.posted?.views ? `${big(b.posted.views)} views` : null, b.followers ? `${big(b.followers)} followers` : null].filter(Boolean).join(', ') || 'Followers and views']] : []),
      ['trello', 'Cards', Trello, n ? `${many(n, 'card')} on the board` : 'No cards yet'],
      ['projects', 'Projects', Briefcase, ps ? `${many(ps, 'project')} running` : 'Nothing running'],
      ...(b.ads ? [['ads', 'Ads', Broadcast, b.ads.active?.length ? `${many(b.ads.active.length, 'ad')} live, ${usd(b.ads.spentMonth)} spent` : b.ads.spentMonth ? `${usd(b.ads.spentMonth)} spent this month` : 'Nothing live']] : []),
    ];
  };
  const go = (id) => { const el = document.getElementById(`brand-${id}`), b = board.current; b.scrollTo({ left: el.offsetLeft - b.offsetLeft - (b.clientWidth - el.offsetWidth) / (innerWidth < 769 ? 2 : 1e9), behavior: 'smooth' }); };
  return (
    <div className="kb-page">
      {user.is_super && !all.some(b => b.linked) && <Link to="/admin/orion" className="card orion-hint"><Plugs size={30}/><div><b>Connect ORION</b><small>Trello progress, Instagram posts and ads appear on every brand.</small></div></Link>}
      <div className="kb-top"><h1>Brands</h1><ActiveSwitch on={active} set={setActive} active={all.filter(b => b.active).length} all={all.length}/>
        {all.length > 5 && <div className="search-bar"><Search size={16}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a brand" aria-label="Find a brand"/></div>}
        {admin && <div className="kb-more"><button className="task-find" onClick={() => setChoose(true)} aria-label="Choose active clients" title="Choose active clients"><Sliders size={20}/></button></div>}</div>
      {list.length > 2 && <nav className="kb-jump" aria-label="Go to a brand">{list.map(b => <button key={b.id} onClick={() => go(b.id)} aria-label={b.name} title={b.name}><BrandFace brand={b} size={46}/></button>)}</nav>}
      {!list.length ? <div className="card"><p>{!all.length ? 'Brands appear here as soon as there is a client.' : find ? 'No brand has that name.' : 'No client is marked active.'}</p></div> :
      <div className="kb brands-kb" ref={board}>{list.map((b, i) => (
        <section key={b.id} id={`brand-${b.id}`} className={`kl ${b.active ? '' : 'rest'}`} aria-label={b.name} style={{ '--b': b.color || 'var(--text4)', '--i': Math.min(i, 8) }}>
          <header><BrandFace brand={b} size={54}/><div><Link to={`${homePath(user.role)}/brands/${b.id}`}>{b.name}</Link><small>{!b.active ? 'Resting' : b.flag ? <em className="need">Needs you</em> : b.ig ? <><Instagram size={15}/> {b.ig}</> : b.industry || 'Brand'}</small></div><PrivateTag on={b.is_private}/></header>
          <div className="kl-cards">{tiles(b).map(([k, label, Icon, words, extra, hot]) => <button key={k} className={`tile ${hot ? 'hot' : ''}`} data-k={k} onClick={() => show(b.id, k)}><Icon size={34}/><span><b>{label}</b><small>{words}</small></span>{extra}</button>)}</div>
        </section>))}</div>}
      {at && <BrandPeek key={at} id={at} at={see} onAt={k => show(at, k)} onClose={() => show(null)}/>}
      {choose && <ChooseActive brands={all} onClose={() => setChoose(false)}/>}
    </div>
  );
};
