import { Children, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Art } from '../components/Art';
import { artFor } from '../lib/art';
import { Check, ExternalLink, Instagram } from '../lib/icons';
import { addDays, prettyDay, today } from '../lib/tasks';
import { WEEK, daysText, mondayOf, usePosting } from '../lib/posting';
import { homePath } from '../lib/worlds';
import { HideButton } from '../components/HideButton';
import { Fold, Folds } from '../components/Fold';
import { BrandFace, Pace, Ring } from '../components/BrandFace';
import { big } from '../components/PostLine';
import { Posted } from './worlds/WorkPage';
import { PostCard } from '../components/PostCard';
import { BoardCard } from '../components/CardFace';
import { CardSheet } from '../components/CardSheet';
import { useGet } from '../lib/useGet';
import { Modal, PrivateTag, Roll, Spinner, timeAgo, toast } from '../components/ui';
import { monthGone, usd } from '../lib/brandfacts';

const STATE = { DONE: ['Ready', 'ok'], POSTED: ['Posted', 'ok'], EDIT: ['Editing', 'go'], REV: ['Revision', 'warn'] };
const Nothing = ({ children }) => <div className="card"><p>{children}</p></div>;

// Everything about one brand, loaded once
const useBrand = (id) => {
  const [b, setB] = useState(() => api.peek(`/brands/${id}`) || null), [error, setError] = useState('');
  const { data: plan, save, load } = usePosting(mondayOf(today()), 14);
  useEffect(() => { setB(api.peek(`/brands/${id}`) || null); api.get(`/brands/${id}`).then(setB).catch(e => setError(e.message)); }, [id]);
  return { b, setB, error, plan, save, load };
};

const useSections = ({ b, setB, plan, save, load }) => {
  const { user } = useAuth(), admin = user.role === 'admin', home = homePath(user.role), got = useGet(['/board', '/users']), [card, setCard] = useState(null);
  if (!b) return {};
  const cards = got?.[0].lists.find(l => l.brand?.id === b.id)?.cards || [], people = new Map((got?.[1] || []).map(u => [u.id, u]));
  const p = b.project, gone = monthGone(), slots = (plan?.slots || []).filter(s => s.brand_id === b.id && (s.date >= addDays(today(), -4) || s.live.length));
  const days = async (d) => { const next = b.posting_days.includes(d) ? b.posting_days.filter(x => x !== d) : [...b.posting_days, d]; try { const r = await api.put(`/brands/${b.id}`, { posting_days: next }); setB(o => ({ ...o, ...r, projects: o.projects })); load(); } catch (e) { toast.error(e.message); } };
  const figures = [p?.total ? ['Pieces ready', <>{p.done}<small>/{p.total}</small></>] : null, b.posted ? ['Posted this month', b.posted.total] : null, b.posted?.views ? ['Views this month', big(b.posted.views)] : null, b.followers ? ['Followers', big(b.followers)] : null, b.ads?.spentMonth ? ['Ad spend this month', usd(b.ads.spentMonth)] : null].filter(Boolean);
  return { folds: <>
        <Fold id="month" label={p?.name || 'This month'} count={p?.total ? `${p.done}/${p.total}` : null} hint="Every video and where it is">{p?.items?.length ? <div className="card pieces">{p.items.map((it, i) => { const [label, tone] = it.posted ? STATE.POSTED : STATE[it.status] || ['To do', '']; return <div key={i}><i className={tone}>{tone === 'ok' ? <Check size={13}/> : i + 1}</i><span>{it.name}</span><em className={tone}>{label}</em></div>; })}{p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">Open in Trello <ExternalLink size={14}/></a>}</div>
            : <Nothing>{b.linked ? 'This month’s Trello card has no numbered list yet.' : admin ? 'Trello progress appears here once ORION is connected.' : 'Nothing listed for this month yet.'}</Nothing>}{b.note && <div className="card"><b>Your note in ORION</b><p>{b.note}</p></div>}</Fold>
        <Fold id="posting" label="Posting" hint={daysText(b.posting_days)}>{slots.length ? slots.map(s => <PostCard key={s.date} slot={s} brand={b} steps={plan.checklist} save={save} reload={load} showDay startOpen={s.date === today()}/>) : <Nothing>No posts planned for these two weeks.</Nothing>}{admin && <div className="card days-card"><b>Posting days</b><div className="days-pick">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-pressed={b.posting_days.includes(d)} aria-label={WEEK[d]} onClick={() => days(d)}>{WEEK[d].slice(0, 2)}</button>)}</div></div>}</Fold>
        <Fold id="projects" label="Projects" count={b.projects.length} hint="Work in Filmelo">{b.projects.length ? <div className="trello">{b.projects.map(x => <Link key={x.id} to={`${home}/projects`} className="tcard"><b>{x.title}</b><Pace value={x.tasks ? x.done / x.tasks : 0} label={`${x.done} of ${x.tasks} tasks done`}/><small>{x.done} of {x.tasks} tasks{x.due_date ? ` · due ${prettyDay(x.due_date, { day: 'numeric', month: 'short' })}` : ''}</small></Link>)}</div> : <Nothing>No Filmelo projects for this brand yet.</Nothing>}</Fold>
        {figures.length > 0 && <Fold id="numbers" label="Numbers" hint="Followers, views and posts this month"><div className="figures">{figures.map(([l, v]) => <div key={l}><b>{typeof v === 'string' || typeof v === 'number' ? <Roll value={v}/> : v}</b><span>{l}</span></div>)}</div></Fold>}
        {b.linked && <Fold id="posted" label="Posted" hint="Everything that has gone out" all={['All posts by month', `${home}/posted?brand=${b.id}`]}><Posted brand={b.id}/></Fold>}
        <Fold id="trello" label="Cards" count={cards.length} hint="This brand’s list on the board" all={['Open the board', `${home}/trello`]}>{cards.length ? <div className="kc-grid">{cards.map(c => <BoardCard key={c.id} c={c} people={people} onOpen={setCard}/>)}</div> : <Nothing>No cards for this brand yet.</Nothing>}</Fold>
        {b.ads && <Fold id="ads" label="Ads" hint="Spend and what is live"><div className="brand-cols"><section className="card ads-card"><Ring value={b.ads.spentMonth} total={b.ads.budget || b.ads.spentMonth || 1} size={150}><span>{usd(b.ads.spentMonth)}</span></Ring><div><h2>{b.ads.budget ? `of ${usd(b.ads.budget)} this month` : 'No set budget'}</h2><p>{usd(b.ads.spentYesterday)} spent yesterday.{b.ads.budget ? ` ${Math.round(gone * 100)}% of the month has gone.` : ''}</p>{b.ads.budget > 0 && <Pace value={b.ads.spentMonth / b.ads.budget} pace={gone} over={b.ads.spentMonth > b.ads.budget} label="Budget used against the month"/>}</div></section>
        <section className="card"><h2 className="card-title">{b.ads.active.length ? 'Live now' : 'Nothing live right now'}</h2>{b.ads.active.map(a => <div key={a} className="live-ad"><span className="pulse"/>{a}</div>)}</section></div></Fold>}
      </>, sheet: card && <CardSheet key={card} id={card} known={cards.flatMap(c => c.labels)} onClose={() => setCard(null)}/> };
};

// One section on its own, opened from the brand columns
const PEEK = { month: 'Videos', posting: 'Posting', posted: 'Posted', numbers: 'Numbers', projects: 'Projects', trello: 'Cards', ads: 'Ads' };
export const BrandPeek = ({ id, at, onAt, onClose }) => {
  const { user } = useAuth(), x = useBrand(id), { folds, sheet } = useSections(x), { b, error } = x;
  const parts = folds ? Children.toArray(folds.props.children).filter(f => f.props?.id) : [], now = parts.find(f => f.props.id === at) || parts[0];
  return <><Modal open onClose={onClose} title={b?.name || 'Brand'} size="modal-peek">
    {error ? <p>{error}</p> : !b ? <div className="center-pad"><Spinner/></div> : <><nav className="peek-tabs" aria-label="Sections">{parts.map(f => <button key={f.props.id} data-k={f.props.id} ref={f === now ? (n => n?.scrollIntoView({ block: 'nearest', inline: 'center' })) : undefined} aria-pressed={f === now} onClick={() => onAt(f.props.id)}>{PEEK[f.props.id]}</button>)}</nav>
      <div className="peek-body" key={now.props.id}>{now.props.children}</div>
      <div className="card-end">{now.props.all && <Link className="btn btn-secondary" to={now.props.all[1]}>{now.props.all[0]}</Link>}<Link className="btn btn-secondary" to={`${homePath(user.role)}/brands/${id}`}>Whole brand page</Link></div></>}</Modal>{sheet}</>;
};

export const BrandPage = () => {
  const { id } = useParams(), { user } = useAuth(), home = homePath(user.role), x = useBrand(id), { folds, sheet } = useSections(x), { b, setB, error } = x;
  if (error) return <div className="card"><p>{error}</p><Link to={`${home}/brands`} className="btn btn-secondary" style={{ marginTop: '1rem' }}>All brands</Link></div>;
  if (!b) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;

  return (
    <div className="brand-page" style={{ '--c': b.color || undefined }}>
      <section className="brand-hero">
        <Art id={artFor(b)} size={300} className="brand-art"/>
        <div className="brand-id">{b.picture && <BrandFace brand={b} size={72}/>}<div><h1>{b.name}</h1><p>{b.ig ? <a href={`https://www.instagram.com/${b.ig}/`} target="_blank" rel="noopener noreferrer"><Instagram size={17}/> @{b.ig}</a> : b.industry}{b.deliver && <span>{b.deliver}</span>}</p></div></div>
        <div className="brand-chips"><PrivateTag on={b.is_private}/><span className="chip-soft">Posts {daysText(b.posting_days)}</span>{b.website && <a className="chip-soft" href={b.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink size={13}/></a>}
          {'is_hidden' in b && <HideButton kind={b.client_id ? 'client' : 'brand'} id={b.client_id || b.id} item={{ is_hidden: b.is_private, id: b.id }} name={b.name} onChange={h => setB(o => ({ ...o, is_private: h, is_hidden: h }))}/>}</div>
      </section>
      {b.flag && <div className="card brand-flag"><b>Needs you</b><p>{b.flag}</p></div>}
      <Folds start="month">{folds}</Folds>
      {sheet}
      {b.orion_at && <p className="fresh">From ORION, {timeAgo(b.orion_at)}</p>}
    </div>
  );
};
