import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Art } from '../components/Art';
import { artFor } from '../lib/art';
import { ArrowLeft, Check, ExternalLink, Instagram, Play } from '../lib/icons';
import { addDays, prettyDay, today } from '../lib/tasks';
import { WEEK, daysText, mondayOf, usePosting } from '../lib/posting';
import { homePath } from '../components/Sidebar';
import { HideButton } from '../components/HideButton';
import { BrandFace, Pace, Ring } from '../components/BrandFace';
import { PostCard } from '../components/PostCard';
import { PrivateTag, Roll, Spinner, timeAgo, toast } from '../components/ui';
import { monthGone, usd } from './BrandsPage';

const STATE = { DONE: ['Ready', 'ok'], POSTED: ['Posted', 'ok'], EDIT: ['Editing', 'go'], REV: ['Revision', 'warn'] };
const big = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : Number(n || 0).toLocaleString('en-US');
const Nothing = ({ children }) => <div className="card"><p>{children}</p></div>;

const Post = ({ p }) => {
  const [bad, setBad] = useState(false);
  return <a className="wall-post" href={p.url || undefined} target="_blank" rel="noopener noreferrer">
    {p.picture && !bad ? <img src={p.picture} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/> : <span className="wall-blank"><Play size={30}/></span>}
    <span className="wall-type">{p.type || 'Post'}</span><span className="wall-text"><b>{p.views ? `${big(p.views)} views` : timeAgo(p.at)}</b>{p.caption || 'No caption'}</span></a>;
};

// Join an ORION brand that came in by itself to the right client
const Join = ({ brand, onDone }) => {
  const [clients, setClients] = useState(null);
  useEffect(() => { Promise.all([api.get('/clients'), api.get('/brands')]).then(([c, b]) => setClients(c.filter(x => !b.some(y => y.client_id === x.id && y.linked)))).catch(() => {}); }, []);
  if (!clients?.length) return null;
  const pick = async (e) => { if (!e.target.value) return; try { onDone(await api.put(`/brands/${brand.id}`, { client_id: e.target.value })); toast.success('Joined'); } catch (err) { toast.error(err.message); } };
  return <div className="card join"><p>This brand came from ORION. If it’s already one of your clients, join them.</p><select className="form-select" defaultValue="" onChange={pick} aria-label="Join to a client"><option value="">Choose the client</option>{clients.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}</select></div>;
};

export const BrandPage = () => {
  const { id } = useParams(), { user } = useAuth(), admin = user.role === 'admin', home = homePath(user.role);
  const [b, setB] = useState(() => api.peek(`/brands/${id}`) || null), [error, setError] = useState(''), [tab, setTab] = useState('Overview');
  const { data: plan, save, load } = usePosting(mondayOf(today()), 14);
  useEffect(() => { setB(api.peek(`/brands/${id}`) || null); api.get(`/brands/${id}`).then(setB).catch(e => setError(e.message)); }, [id]);
  if (error) return <div className="card"><p>{error}</p><Link to={`${home}/brands`} className="btn btn-secondary" style={{ marginTop: '1rem' }}>All brands</Link></div>;
  if (!b) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;

  const p = b.project, gone = monthGone(), slots = (plan?.slots || []).filter(s => s.brand_id === b.id && (s.date >= addDays(today(), -4) || s.live.length));
  const tabs = ['Overview', ...(b.linked ? ['Posts', 'Trello'] : []), ...(b.ads ? ['Ads'] : []), 'Projects'];
  const days = async (d) => { const next = b.posting_days.includes(d) ? b.posting_days.filter(x => x !== d) : [...b.posting_days, d]; try { const r = await api.put(`/brands/${b.id}`, { posting_days: next }); setB(o => ({ ...o, ...r, projects: o.projects })); load(); } catch (e) { toast.error(e.message); } };
  const figures = [p?.total ? ['Pieces ready', <>{p.done}<small>/{p.total}</small></>] : null, b.posted ? ['Posted this month', b.posted.total] : null, b.posted?.views ? ['Views this month', big(b.posted.views)] : null, b.followers ? ['Followers', big(b.followers)] : null, b.ads?.spentMonth ? ['Ad spend this month', usd(b.ads.spentMonth)] : null].filter(Boolean);
  return (
    <div className="brand-page" style={{ '--c': b.color || undefined }}>
      <section className="brand-hero">
        <Link to={`${home}/brands`} className="btn btn-ghost btn-sm back"><ArrowLeft size={16}/> Brands</Link>
        <Art id={artFor(b)} size={300} className="brand-art"/>
        <div className="brand-id">{b.picture && <BrandFace brand={b} size={72}/>}<div><h1>{b.name}</h1><p>{b.ig ? <a href={`https://www.instagram.com/${b.ig}/`} target="_blank" rel="noopener noreferrer"><Instagram size={17}/> @{b.ig}</a> : b.industry}{b.deliver && <span>{b.deliver}</span>}</p></div></div>
        <div className="brand-chips"><PrivateTag on={b.is_private}/><span className="chip-soft">Posts {daysText(b.posting_days)}</span>{b.website && <a className="chip-soft" href={b.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink size={13}/></a>}
          {'is_hidden' in b && <HideButton kind={b.client_id ? 'client' : 'brand'} id={b.client_id || b.id} item={{ is_hidden: b.is_private, id: b.id }} name={b.name} onChange={h => setB(o => ({ ...o, is_private: h, is_hidden: h }))}/>}</div>
      </section>
      {b.flag && <div className="card brand-flag"><b>Needs you</b><p>{b.flag}</p></div>}
      {figures.length > 0 && <div className="figures">{figures.map(([l, v]) => <div key={l}><b>{typeof v === 'string' || typeof v === 'number' ? <Roll value={v}/> : v}</b><span>{l}</span></div>)}</div>}
      <nav className="place-tabs inner" aria-label="Brand sections">{tabs.map(t => <button key={t} className={tab === t ? 'active' : ''} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</nav>

      {tab === 'Overview' && <div className="brand-cols">
        <section><h2 className="sec">Posting</h2>{slots.length ? slots.map(s => <PostCard key={s.date} slot={s} brand={b} steps={plan.checklist} save={save} reload={load} showDay startOpen={s.date === today()}/>) : <Nothing>No posts planned for these two weeks.</Nothing>}
          {admin && <div className="card days-card"><b>Posting days</b><div className="days-pick">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-pressed={b.posting_days.includes(d)} aria-label={WEEK[d]} onClick={() => days(d)}>{WEEK[d].slice(0, 2)}</button>)}</div></div>}</section>
        <section><h2 className="sec">{p?.name || 'This month'}</h2>
          {p?.items?.length ? <div className="card pieces">{p.items.map((it, i) => { const [label, tone] = it.posted ? STATE.POSTED : STATE[it.status] || ['To do', '']; return <div key={i}><i className={tone}>{tone === 'ok' ? <Check size={13}/> : i + 1}</i><span>{it.name}</span><em className={tone}>{label}</em></div>; })}{p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">Open in Trello <ExternalLink size={14}/></a>}</div>
            : <Nothing>{b.linked ? 'This month’s Trello card has no numbered list yet.' : admin ? 'Trello progress appears here once ORION is connected.' : 'Nothing listed for this month yet.'}</Nothing>}
          {b.note && <div className="card"><b>Your note in ORION</b><p>{b.note}</p></div>}
          {admin && !b.client_id && <Join brand={b} onDone={r => { setB(null); location.replace(`${home}/brands/${r.id}`); }}/>}</section>
      </div>}
      {tab === 'Posts' && (b.posts.length ? <div className="wall">{b.posts.map(x => <Post key={x.id} p={x}/>)}</div> : <Nothing>ORION hasn’t seen any posts for this brand yet.</Nothing>)}
      {tab === 'Trello' && (b.cards.length ? <div className="trello">{b.cards.map(c => <a key={c.id} href={c.url} target="_blank" rel="noopener noreferrer" className={`tcard ${c.done ? 'is-done' : ''}`}>{c.labels.length > 0 && <div className="tcard-labels">{c.labels.map(l => <span key={l} className="tlabel">{l}</span>)}</div>}<b>{c.name}</b>{c.checklist?.total > 0 && <Pace value={c.checklist.done / c.checklist.total} label={`${c.checklist.done} of ${c.checklist.total} done`}/>}<small>{[c.due && `Due ${prettyDay(c.due.slice(0, 10), { day: 'numeric', month: 'short' })}`, c.checklist?.total > 0 && `${c.checklist.done} of ${c.checklist.total}`].filter(Boolean).join(' · ') || 'Open card'}</small></a>)}</div> : <Nothing>No cards in this brand’s Trello list.</Nothing>)}
      {tab === 'Ads' && b.ads && <div className="brand-cols"><section className="card ads-card"><Ring value={b.ads.spentMonth} total={b.ads.budget || b.ads.spentMonth || 1} size={150}><span>{usd(b.ads.spentMonth)}</span></Ring><div><h2>{b.ads.budget ? `of ${usd(b.ads.budget)} this month` : 'No set budget'}</h2><p>{usd(b.ads.spentYesterday)} spent yesterday.{b.ads.budget ? ` ${Math.round(gone * 100)}% of the month has gone.` : ''}</p>{b.ads.budget > 0 && <Pace value={b.ads.spentMonth / b.ads.budget} pace={gone} over={b.ads.spentMonth > b.ads.budget} label="Budget used against the month"/>}</div></section>
        <section className="card"><h2 className="card-title">{b.ads.active.length ? 'Live now' : 'Nothing live right now'}</h2>{b.ads.active.map(a => <div key={a} className="live-ad"><span className="pulse"/>{a}</div>)}</section></div>}
      {tab === 'Projects' && (b.projects.length ? <div className="trello">{b.projects.map(x => <Link key={x.id} to={`${home}/projects`} className="tcard"><b>{x.title}</b><Pace value={x.tasks ? x.done / x.tasks : 0} label={`${x.done} of ${x.tasks} tasks done`}/><small>{x.done} of {x.tasks} tasks{x.due_date ? ` · due ${prettyDay(x.due_date, { day: 'numeric', month: 'short' })}` : ''}</small></Link>)}</div> : <Nothing>No Filmelo projects for this brand yet.</Nothing>)}
      {b.orion_at && <p className="fresh">From ORION, {timeAgo(b.orion_at)}</p>}
    </div>
  );
};
