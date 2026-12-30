import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { Art } from '../components/Art';
import { artFor } from '../lib/art';
import { Rename, renameCard } from '../components/Rename';
import { ProjectPortal } from '../components/Portal';
import { ExternalLink, Eye, Instagram, Plus } from '../lib/icons';
import { addDays, tasksChanged, today } from '../lib/tasks';
import { WEEK, daysText, mondayOf, usePosting } from '../lib/posting';
import { homePath } from '../lib/worlds';
import { HideButton } from '../components/HideButton';
import { Fold, Folds, Panel, Tiles, parts } from '../components/Fold';
import { ColorWheel } from '../components/ColorWheel';
import { EditField, SaveBar } from '../components/EditField';
import { CardVideos } from '../components/Videos';
import { BrandFace } from '../components/BrandFace';
import { big } from '../components/PostLine';
import { PostedStatics } from '../components/PostedStatics';
import { BrandAds } from '../components/Ads';
import { Library } from '../components/Library';
import { ClientTeam, FileLines } from '../components/WorkBits';
import { PostCard } from '../components/PostCard';
import { cardStyle } from '../components/CardFace';
import { useGet } from '../lib/useGet';
import { useFeed } from '../lib/look';
import { BrandProfile } from './feed/BrandProfile';
import { Modal, PrivateTag, Roll, Spinner, timeAgo, toast } from '../components/ui';

const Nothing = ({ children }) => <div className="card"><p>{children}</p></div>;

// Everything about one brand, loaded once
const useBrand = (id) => {
  const [b, setB] = useState(() => api.peek(`/brands/${id}`) || null), [error, setError] = useState('');
  const { data: plan, save, load } = usePosting(mondayOf(today()), 14);
  useEffect(() => { setError(''); setB(api.peek(`/brands/${id}`) || null); const get = () => api.get(`/brands/${id}`).then(setB).catch(e => setError(e.message)); get(); window.addEventListener('fm:tasks', get); return () => window.removeEventListener('fm:tasks', get); }, [id]);
  return { b, setB, error, plan, save, load };
};

const useSections = ({ b, setB, plan, save, load }) => {
  const { user } = useAuth(), admin = user.role === 'admin', home = homePath(user.role), got = useGet(['/board', '/users', '/brands/progress', '/deliverables']), feed = useFeed();
  if (!b) return {};
  const cards = got?.[0].lists.find(l => l.brand?.id === b.id)?.cards || [], month = got?.[2].find(m => m.brand_id === b.id), team = (got?.[1] || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), files = (got?.[3] || []).filter(f => f.client_id && f.client_id === b.client_id);
  const change = async (body) => { const r = await api.put(`/brands/${b.id}`, body); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); toast.success('Saved'); };
  const p = b.project, slots = (plan?.slots || []).filter(s => s.brand_id === b.id && (s.date >= addDays(today(), -4) || s.live.length));
  const days = async (d) => { const next = b.posting_days.includes(d) ? b.posting_days.filter(x => x !== d) : [...b.posting_days, d]; try { const r = await api.put(`/brands/${b.id}`, { posting_days: next }); setB(o => ({ ...o, ...r, projects: o.projects })); load(); } catch (e) { toast.error(e.message); } };
  const figures = [p?.total ? ['Pieces ready', <>{p.done}<small>/{p.total}</small></>] : null, b.posted ? ['Posted this month', b.posted.total] : null, b.posted?.views ? ['Views this month', big(b.posted.views)] : null, b.followers ? ['Followers', big(b.followers)] : null].filter(Boolean);
  return { folds: <>
        <Fold id="month" label="Videos" count={month?.total ? `${month.edited}/${month.total}` : null} hint={month?.project ? `${month.project.title}. Tap a video to change anything about it.` : 'Every video and where it is'}><BrandWork b={b} cards={cards} now={month?.project?.card_id} team={team} admin={admin}/></Fold>
        <Fold id="statics" label="Static posts" count={month?.statics?.length ? `${month.statics.filter(t => t.status === 'done').length}/${month.statics.length}` : null} hint="Designs and pictures for each project"><BrandWork kind="static" b={b} cards={cards} now={month?.project?.card_id} team={team} admin={admin}/></Fold>
        <Fold id="posting" label="Posts" hint={`Coming, then posted. ${daysText(b.posting_days)}`}><h3 className="posts-h">Coming</h3>{slots.length ? slots.map(s => <PostCard key={s.date} slot={s} brand={b} steps={plan.checklist} save={save} reload={load} showDay startOpen={s.date === today()}/>) : <Nothing>No posts planned for these two weeks.</Nothing>}{admin && <div className="card days-card"><b>Posting days</b><div className="days-pick">{[1, 2, 3, 4, 5, 6, 0].map(d => <button key={d} aria-pressed={b.posting_days.includes(d)} aria-label={WEEK[d]} onClick={() => days(d)}>{WEEK[d].slice(0, 2)}</button>)}</div></div>}{b.linked && !feed && <><h3 className="posts-h">Posted</h3><Library brand={b.id}/></>}</Fold>
        {figures.length > 0 && <Fold id="numbers" label="Numbers" hint="Read from Instagram, so they always match the real account"><div className="figures">{figures.map(([l, v]) => <div key={l}><b>{typeof v === 'string' || typeof v === 'number' ? <Roll value={v}/> : v}</b><span>{l}</span></div>)}</div></Fold>}
        {admin && b.ads && <Fold id="ads" label="Ads" hint="What is spent this month and what is live"><BrandAds b={b} save={change}/></Fold>}
        {files.length > 0 && <Fold id="files" label="Files" count={files.length} hint="Finished videos and designs" all={['All files', `${home}/deliverables`]}><FileLines list={files} base={home}/></Fold>}
        {admin && b.client_id && <Fold id="workdone" label="Work done" hint="Everything made for them, with the files from Google Drive"><div className="card wd-door"><p>A map of every plan, document, video and design for this client. They see it in their own portal once you show it.</p><Link className="btn btn-primary" to={`/admin/work-done/${b.client_id}`}>Open Work done</Link></div></Fold>}
        {admin && <Fold id="details" label="Details" hint="Change anything, then Save"><Details b={b} change={change} days={days}/></Fold>}
      </> };
};

// This month's project first; the others are one tap away, and a new one starts right here
const BrandWork = ({ b, cards, now, team, admin, kind }) => {
  const { setPanel } = useWorkspace(), [sees, setSees] = useState(false), stat = kind === 'static', own = cards.filter(c => c.project_id || /^project\b/i.test(c.title)), [pick, setPick] = useState(null), id = [pick, now].find(x => own.some(c => c.id === x)) || own.find(c => c.stage !== 'done')?.id || own[0]?.id;
  const add = admin && b.client_id && <button className="btn btn-secondary new-project" onClick={() => setPanel({ create: { kind: 'project', client_id: b.client_id } })}><Plus size={18} strokeWidth={3}/> New project</button>;
  if (!id) return <><Nothing>No project yet for this brand.</Nothing>{add}{stat && admin && <PostedStatics b={b}/>}</>;
  const portal = admin && <button className="btn btn-secondary new-project" onClick={() => setSees(true)}><Eye size={18}/> What the client sees</button>, at = own.find(c => c.id === id);
  return <>{sees && at?.project_id && <Modal open onClose={() => setSees(false)} title={`What the client sees: ${at.title}`} size="modal-task"><div className="modal-body"><ProjectPortal id={at.project_id}/></div></Modal>}<div className="which-row"><div className="which" role="group" aria-label="Which project">{own.slice(0, 8).map(c => <button key={c.id} style={cardStyle(c)} aria-pressed={c.id === id} onClick={() => setPick(c.id)}>{c.title}<b>{stat ? `${c.statics_done || 0}/${c.statics || 0}` : `${c.videos_done}/${c.videos}`}</b></button>)}{admin && at && <Rename text name={at.title} what="project" onSave={renameCard(at.id)}/>}</div>{portal}{add}</div><CardVideos key={id} id={id} team={team} kind={kind}/>{stat && admin && <PostedStatics b={b}/>}</>;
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
        <div className="brand-id">{b.picture && <BrandFace brand={b} size={72}/>}<div><h1>{b.name}{user.role === 'admin' && <Rename name={b.name} what="brand" onSave={async name => { const r = await api.put(`/brands/${b.id}`, { name }); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); }}/>}</h1><p>{b.ig ? <a href={`https://www.instagram.com/${b.ig}/`} target="_blank" rel="noopener noreferrer"><Instagram size={17}/> @{b.ig}</a> : b.industry}{b.deliver && <span>{b.deliver}</span>}</p></div></div>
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
