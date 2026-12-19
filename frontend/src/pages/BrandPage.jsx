import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Art } from '../components/Art';
import { artFor } from '../lib/art';
import { ExternalLink, Instagram } from '../lib/icons';
import { addDays, tasksChanged, today } from '../lib/tasks';
import { WEEK, daysText, mondayOf, usePosting } from '../lib/posting';
import { homePath } from '../lib/worlds';
import { HideButton } from '../components/HideButton';
import { Fold, Folds, Panel, Tiles, parts } from '../components/Fold';
import { AddLine } from '../components/AddLine';
import { ColorWheel } from '../components/ColorWheel';
import { EditField, SaveBar } from '../components/EditField';
import { CardVideos } from '../components/Videos';
import { BrandFace, Pace, Ring } from '../components/BrandFace';
import { big } from '../components/PostLine';
import { Library } from '../components/Library';
import { ClientTeam, FileLines } from '../components/WorkBits';
import { PostCard } from '../components/PostCard';
import { BoardCard, cardStyle } from '../components/CardFace';
import { CardSheet } from '../components/CardSheet';
import { useGet } from '../lib/useGet';
import { useFeed } from '../lib/look';
import { BrandProfile } from './feed/BrandProfile';
import { Modal, PrivateTag, Roll, Spinner, timeAgo, toast } from '../components/ui';
import { monthGone, usd } from '../lib/brandfacts';

const Nothing = ({ children }) => <div className="card"><p>{children}</p></div>;

// Everything about one brand, loaded once
const useBrand = (id) => {
  const [b, setB] = useState(() => api.peek(`/brands/${id}`) || null), [error, setError] = useState('');
  const { data: plan, save, load } = usePosting(mondayOf(today()), 14);
  useEffect(() => { setError(''); setB(api.peek(`/brands/${id}`) || null); const get = () => api.get(`/brands/${id}`).then(setB).catch(e => setError(e.message)); get(); window.addEventListener('fm:tasks', get); return () => window.removeEventListener('fm:tasks', get); }, [id]);
  return { b, setB, error, plan, save, load };
};

const useSections = ({ b, setB, plan, save, load }) => {
  const { user } = useAuth(), admin = user.role === 'admin', home = homePath(user.role), got = useGet(['/board', '/users', '/brands/progress', '/deliverables']), [card, setCard] = useState(null);
  if (!b) return {};
  const cards = got?.[0].lists.find(l => l.brand?.id === b.id)?.cards || [], people = new Map((got?.[1] || []).map(u => [u.id, u])), month = got?.[2].find(m => m.brand_id === b.id), team = (got?.[1] || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), files = (got?.[3] || []).filter(f => f.client_id && f.client_id === b.client_id);
  const change = async (body) => { const r = await api.put(`/brands/${b.id}`, body); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); toast.success('Saved'); };
  const p = b.project, gone = monthGone(), slots = (plan?.slots || []).filter(s => s.brand_id === b.id && (s.date >= addDays(today(), -4) || s.live.length));
  const days = async (d) => { const next = b.posting_days.includes(d) ? b.posting_days.filter(x => x !== d) : [...b.posting_days, d]; try { const r = await api.put(`/brands/${b.id}`, { posting_days: next }); setB(o => ({ ...o, ...r, projects: o.projects })); load(); } catch (e) { toast.error(e.message); } };
  const figures = [p?.total ? ['Pieces ready', <>{p.done}<small>/{p.total}</small></>] : null, b.posted ? ['Posted this month', b.posted.total] : null, b.posted?.views ? ['Views this month', big(b.posted.views)] : null, b.followers ? ['Followers', big(b.followers)] : null, b.ads?.spentMonth ? ['Ad spend this month', usd(b.ads.spentMonth)] : null].filter(Boolean);
  return { folds: <>
        <Fold id="month" label="Videos" count={month?.total ? `${month.edited}/${month.total}` : null} hint={month?.project ? `${month.project.title}. Tap a video to change anything about it.` : 'Every video and where it is'}><BrandVideos b={b} cards={cards} now={month?.project?.card_id} team={team} admin={admin}/></Fold>
        {b.linked && <Fold id="posted" label="Posted" hint="Straight from Instagram, one month at a time"><Library brand={b.id}/></Fold>}
        <Fold id="posting" label="Posting" hint={daysText(b.posting_days)}>{slots.length ? slots.map(s => <PostCard key={s.date} slot={s} brand={b} steps={plan.checklist} save={save} reload={load} showDay startOpen={s.date === today()}/>) : <Nothing>No posts planned for these two weeks.</Nothing>}{admin && <div className="card days-card"><b>Posting days</b><div className="days-pick">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-pressed={b.posting_days.includes(d)} aria-label={WEEK[d]} onClick={() => days(d)}>{WEEK[d].slice(0, 2)}</button>)}</div></div>}</Fold>
        <Fold id="trello" label="Cards" count={cards.length} hint="The same cards as on the Trello board" all={['Open the board', `${home}/trello`]}>{cards.length ? <div className="kc-grid">{cards.map(c => <BoardCard key={c.id} c={c} people={people} onOpen={setCard}/>)}</div> : <Nothing>No cards for this brand yet.</Nothing>}{admin && <AddLine label="Add card" placeholder="Add a card" onAdd={async title => { const c = await api.post('/board/cards', { title, list: b.id }); tasksChanged(); setCard(c.id); }}/>}</Fold>
        {figures.length > 0 && <Fold id="numbers" label="Numbers" hint="Read from Instagram and Meta, so they always match the real account"><div className="figures">{figures.map(([l, v]) => <div key={l}><b>{typeof v === 'string' || typeof v === 'number' ? <Roll value={v}/> : v}</b><span>{l}</span></div>)}</div></Fold>}
        {b.ads && <Fold id="ads" label="Ads" hint="Spend and what is live"><div className="brand-cols"><section className="card ads-card"><Ring value={b.ads.spentMonth} total={b.ads.budget || b.ads.spentMonth || 1} size={150}><span>{usd(b.ads.spentMonth)}</span></Ring><div><h2>{b.ads.budget ? `of ${usd(b.ads.budget)} this month` : 'No set budget'}</h2><p>{usd(b.ads.spentYesterday)} spent yesterday.{b.ads.budget ? ` ${Math.round(gone * 100)}% of the month has gone.` : ''}</p>{b.ads.budget > 0 && <Pace value={b.ads.spentMonth / b.ads.budget} pace={gone} over={b.ads.spentMonth > b.ads.budget} label="Budget used against the month"/>}</div></section>
        <section className="card"><h2 className="card-title">{b.ads.active.length ? 'Live now' : 'Nothing live right now'}</h2>{b.ads.active.map(a => <div key={a} className="live-ad"><span className="pulse"/>{a}</div>)}</section></div>{admin && <div className="card"><EditField label="Ad budget for a month" type="number" min="0" inputMode="decimal" value={b.ads.budget || ''} placeholder="No set budget" onSave={v => change({ budget: v })}/></div>}</Fold>}
        {files.length > 0 && <Fold id="files" label="Files" count={files.length} hint="Finished videos and designs" all={['All files', `${home}/deliverables`]}><FileLines list={files} base={home}/></Fold>}
        {admin && <Fold id="details" label="Details" hint="Change anything, then Save"><Details b={b} change={change} days={days}/></Fold>}
      </>, sheet: card && <CardSheet key={card} id={card} known={cards.flatMap(c => c.labels)} onClose={() => setCard(null)}/> };
};

// This month's videos first; other cards with videos are one tap away
const BrandVideos = ({ b, cards, now, team, admin }) => {
  const with_ = cards.filter(c => c.videos > 0), [pick, setPick] = useState(null), id = pick || (cards.some(c => c.id === now) ? now : with_[0]?.id), [busy, setBusy] = useState(false);
  const first = async () => { setBusy(true); try { const c = await api.post('/board/cards', { title: `Project ${new Date().toLocaleDateString('en-GB', { month: 'long' })}`, list: b.id }); setPick(c.id); tasksChanged(); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  if (!id) return <><Nothing>No videos are planned for this brand yet.</Nothing>{admin && <button className="btn btn-primary" style={{ justifySelf: 'start' }} disabled={busy} onClick={first}>Start this month’s project</button>}</>;
  return <>{with_.length > 1 && <div className="which" role="group" aria-label="Which project">{with_.slice(0, 8).map(c => <button key={c.id} style={cardStyle(c)} aria-pressed={c.id === id} onClick={() => setPick(c.id)}>{c.title}<b>{c.videos_done}/{c.videos}</b></button>)}</div>}<CardVideos key={id} id={id} team={team}/></>;
};

// Everything we know about the brand, all of it changeable
const Details = ({ b, change, days }) => {
  const got = useGet(b.client_id ? ['/clients', '/users', '/tasks'] : ['/users']), c = got?.[0]?.find(x => x.id === b.client_id), [paint, setPaint] = useState(null);
  const client = async (body) => { await api.put(`/clients/${c.id}`, body); tasksChanged(); toast.success('Saved'); };
  const people = (got?.[1] || []).filter(u => u.role === 'professional' && u.is_active !== false && !u.pending).map(u => ({ ...u, initials: u.avatar_initials || u.name[0], open: got[2].filter(t => t.assigned_to === u.id && t.status !== 'done') }));
  return <div className="details">
    <div className="detail-grid"><EditField label="Name" value={b.name} required onSave={v => change({ name: v })}/><EditField label="What kind of business" value={b.industry} placeholder="Restaurant" onSave={v => change({ industry: v })}/><EditField label="What we make each month" value={b.deliver} placeholder="8 videos and 4 designs" onSave={v => change({ deliver: v })}/><EditField label="Website" type="url" inputMode="url" value={b.website} placeholder="https://" onSave={v => change({ website: v })}/>
      {c && <><EditField label="Contact person" value={c.contact_name} onSave={v => client({ contact_name: v })}/><EditField label="Phone" type="tel" value={c.phone} onSave={v => client({ phone: v })}/><EditField label="Email" type="email" value={c.email} onSave={v => client({ email: v })}/><EditField label="Where they are" value={c.location} onSave={v => client({ location: v })}/></>}</div>
    <EditField area label="Notes" rows={3} value={b.note} onSave={v => change({ note: v })}/>
    <div><h3>Posting days</h3><div className="days-pick">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-pressed={b.posting_days.includes(d)} aria-label={WEEK[d]} onClick={() => days(d)}>{WEEK[d].slice(0, 2)}</button>)}</div></div>
    <div><h3>Working with us</h3><div className="two" role="group" aria-label="Working with us"><button aria-pressed={b.active} onClick={() => !b.active && change({ active: true })}>Active</button><button aria-pressed={!b.active} onClick={() => b.active && change({ active: false })}>Resting</button></div></div>
    {b.client_id && <div className={paint ? 'is-dirty' : ''}><h3>Colour</h3><ColorWheel key={b.color} value={b.color} onChange={setPaint}/>{paint && <SaveBar label="Use this colour" onSave={async () => { try { await change({ color: paint }); setPaint(null); } catch (e) { toast.error(e.message); } }} onCancel={() => setPaint(null)}/>}</div>}
    {c && <div><h3>Who can open it</h3><ClientTeam c={c} people={people}/></div>}</div>;
};

// One section on its own, opened from a brand's column
export const BrandPeek = ({ id, at, onAt, onClose }) => {
  const { user } = useAuth(), x = useBrand(id), { folds, sheet } = useSections(x), { b, error } = x, list = folds ? parts(folds) : [], now = list.find(f => f.props.id === at) || list[0];
  return <><Modal open onClose={onClose} title={b?.name || 'Brand'} size="modal-peek">
    {error ? <p>{error}</p> : !b ? <div className="center-pad"><Spinner/></div> : <><Tiles list={list} at={now.props.id} onPick={onAt}/><Panel part={now}/><div className="card-end"><Link className="btn btn-secondary" to={`${homePath(user.role)}/brands/${id}`}>Whole brand page</Link></div></>}</Modal>{sheet}</>;
};

export const BrandPage = () => {
  const { id } = useParams(), { user } = useAuth(), home = homePath(user.role), x = useBrand(id), { folds, sheet } = useSections(x), { b, setB, error } = x, feed = useFeed();
  if (error) return <div className="card"><p>{error}</p><Link to={`${home}/work`} className="btn btn-secondary" style={{ marginTop: '1rem' }}>All brands</Link></div>;
  if (!b) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;

  if (feed) return <BrandProfile key={b.id} x={x} list={parts(folds)} sheet={sheet}/>;
  return (
    <div className="brand-page" style={{ '--c': b.color || undefined }}>
      <section className="brand-hero">
        <Art id={artFor(b)} size={300} className="brand-art"/>
        <div className="brand-id">{b.picture && <BrandFace brand={b} size={72}/>}<div><h1>{b.name}</h1><p>{b.ig ? <a href={`https://www.instagram.com/${b.ig}/`} target="_blank" rel="noopener noreferrer"><Instagram size={17}/> @{b.ig}</a> : b.industry}{b.deliver && <span>{b.deliver}</span>}</p></div></div>
        <div className="brand-chips"><PrivateTag on={b.is_private}/><span className="chip-soft">Posts {daysText(b.posting_days)}</span>{b.website && <a className="chip-soft" href={b.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink size={13}/></a>}
          {'is_hidden' in b && <HideButton kind={b.client_id ? 'client' : 'brand'} id={b.client_id || b.id} item={{ is_hidden: b.is_private, id: b.id }} name={b.name} onChange={h => setB(o => ({ ...o, is_private: h, is_hidden: h }))}/>}</div>
      </section>
      {b.flag && <div className="card brand-flag"><b>Needs you</b><p>{b.flag}</p><button className="btn btn-secondary btn-sm" onClick={async () => { try { const r = await api.put(`/brands/${b.id}`, { flag: null }); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); } catch (e) { toast.error(e.message); } }}>It’s sorted</button></div>}
      <Folds start="month">{folds}</Folds>
      {sheet}
      {b.orion_at && <p className="fresh">From ORION, {timeAgo(b.orion_at)}</p>}
    </div>
  );
};
