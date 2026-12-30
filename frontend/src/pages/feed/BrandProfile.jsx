import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CalendarCheck, ExternalLink, GridNine, Image, Instagram, Plus } from '../../lib/icons';
import { KINDS, kindStyle } from '../../lib/kinds';
import { daysText } from '../../lib/posting';
import { COLS, stageOf, tasksChanged } from '../../lib/tasks';
import { useGet } from '../../lib/useGet';
import { useTasks } from '../../lib/useTasks';
import { homePath } from '../../lib/worlds';
import { BrandFace } from '../../components/BrandFace';
import { PostedStatics } from '../../components/PostedStatics';
import { Rename, renameCard } from '../../components/Rename';
import { ProjectPortal } from '../../components/Portal';
import { Panel } from '../../components/Fold';
import { HideButton } from '../../components/HideButton';
import { big } from '../../components/PostLine';
import { StoryView } from '../../components/feed/Stories';
import { Poster } from '../../components/feed/Poster';
import { Modal, PrivateTag, toast } from '../../components/ui';
import { PostedGrid } from './FeedPosted';
import { storyBrands } from './FeedHome';

// A brand like a profile: who they are, the numbers, then a grid
export const BrandProfile = ({ x, list, sheet }) => {
  const { b, setB } = x, { user } = useAuth(), { setTaskId, setPanel } = useWorkspace(), admin = user.role === 'admin', base = homePath(user.role), [params, setParams] = useSearchParams(), [part, setPart] = useState(() => list.find(f => f.props.id === params.get('open') && !['month', 'statics', 'posting'].includes(f.props.id))?.props.id || null), [story, setStory] = useState(false), [sees, setSees] = useState(false);
  const { tasks, all } = useTasks(), got = useGet(['/brands', '/brands/progress', '/posting/coming', '/board']), tab = ['posted', 'posting', 'posts'].includes(params.get('tab') || params.get('open')) ? 'posts' : ['statics', 'videos'].find(k => k === (params.get('tab') || params.get('open'))) || 'videos', stat = tab === 'statics';
  const m = got?.[1].find(p => p.brand_id === b.id), cards = got?.[3].lists.find(l => l.brand?.id === b.id)?.cards.filter(c => c.project_id) || [], [pick, setPick] = useState(null), card = cards.find(c => c.id === (pick || m?.project?.card_id)) || cards[0], vids = (card?.items ? card.items : card ? all.filter(t => t.project_id === card.project_id) : []).filter(t => (t.kind === 'static') === stat);
  const more = list.filter(f => !['month', 'statics', 'posting'].includes(f.props.id)), shown = list.find(f => f.props.id === part), posting = list.find(f => f.props.id === 'posting');
  const add = () => setPanel({ create: card?.project_id ? { project_id: card.project_id, kind: stat ? 'static' : 'video' } : { kind: 'project', client_id: b.client_id } });
  const tabs = [['videos', 'Videos', GridNine], ['statics', 'Static posts', Image], ['posts', 'Posts', CalendarCheck]];
  return <div className="ig-profile">
    <section className="ig-who"><button className={`story-ring big ${b.active ? '' : 'seen'}`} onClick={() => b.active && setStory(true)} aria-label={`${b.name} story`}><BrandFace brand={b} size={96}/></button>
      <div><h1>{b.name}<PrivateTag on={b.is_private}/>{admin && <Rename name={b.name} what="brand" onSave={async name => { const r = await api.put(`/brands/${b.id}`, { name }); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); }}/>}</h1><dl><div><dd>{m?.total ? `${m.edited}/${m.total}` : 0}</dd><dt>edited</dt></div>{b.linked && <div><dd>{m?.videos ?? 0}</dd><dt>posted this month</dt></div>}{b.followers > 0 && <div><dd>{big(b.followers)}</dd><dt>followers</dt></div>}</dl></div></section>
    <div className="ig-bio"><p>{[b.industry, b.deliver].filter(Boolean).join(' · ')}</p><p>Posts {daysText(b.posting_days)}</p><p className="ig-links">{b.ig && <a href={`https://www.instagram.com/${b.ig}/`} target="_blank" rel="noopener noreferrer"><Instagram size={17}/> {b.ig}</a>}{b.website && <a href={b.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink size={14}/></a>}</p></div>
    {b.flag && <div className="ig-flag"><b>Needs you</b><p>{b.flag}</p><button className="ig-btn" onClick={async () => { try { const r = await api.put(`/brands/${b.id}`, { flag: null }); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); } catch (e) { toast.error(e.message); } }}>It’s sorted</button></div>}
    {admin && <div className="ig-own"><button className="ig-btn main" onClick={add}><Plus size={17} strokeWidth={3}/> {stat ? 'New static post' : 'New video'}</button><button className="ig-btn" onClick={() => setPanel({ create: { kind: 'project', client_id: b.client_id } })}><Plus size={17} strokeWidth={3}/> New project</button>{card?.project_id && <button className="ig-btn" onClick={() => setSees(true)}>What the client sees</button>}<button className="ig-btn" onClick={() => setPart('details')}>Edit brand</button>{'is_hidden' in b && <HideButton kind={b.client_id ? 'client' : 'brand'} id={b.client_id || b.id} item={{ is_hidden: b.is_private, id: b.id }} name={b.name} onChange={h => setB(o => ({ ...o, is_private: h, is_hidden: h }))}/>}</div>}
    {more.length > 0 && <nav className="stories highlights" aria-label="More about this brand">{more.map(({ props: p }) => { const { icon: I } = KINDS[p.id] || KINDS.more; return <button key={p.id} onClick={() => setPart(p.id)}><span className="story-ring hl" style={kindStyle(p.id)}><i><I size={28}/></i></span><small>{p.label}</small></button>; })}</nav>}
    <div className="ig-tabs icons" role="group" aria-label="Show">{tabs.map(([k, l, I]) => <button key={k} aria-pressed={tab === k} onClick={() => setParams({ tab: k }, { replace: true, preventScrollReset: true })}><I size={21}/> {l}</button>)}</div>
    {tab !== 'posts' && <>{(cards.length > 1 || (admin && card)) && <div className="ig-chips">{admin && card && <Rename text name={card.title} what="project" onSave={renameCard(card.id)}/>}{cards.slice(0, 8).map(c => <button key={c.id} aria-pressed={c.id === card.id} onClick={() => setPick(c.id)}>{c.title}</button>)}</div>}
      {vids.length || admin ? <div className="ig-grid">{vids.map(t => { const mine = admin || t.assigned_to === user.id; return <button key={t.id} disabled={!mine} onClick={() => setTaskId(t.id)} aria-label={`${t.title}, ${COLS.find(c => c.key === stageOf(t)).label}`}><Poster small brand={b} title={t.title} seed={t.id}/><i className={`vid-stage s-${stageOf(t)}`}>{COLS.find(c => c.key === stageOf(t)).label}</i><em>{t.assignee_name ? t.assignee_name.split(' ')[0] : 'Nobody yet'}</em></button>; })}{admin && <button className="ig-add" onClick={add}><Plus size={34}/><span>{stat ? 'Add a static post' : 'Add a video'}</span></button>}</div> : <p className="ig-none">Nothing here for you yet.</p>}{stat && admin && <PostedStatics b={b}/>}</>}
    {tab === 'posts' && posting && <><div className="ig-posting">{posting.props.children}</div>{b.linked && <><h3 className="posts-h">Posted</h3><PostedGrid b={b}/></>}</>}
    {shown && <Modal open onClose={() => setPart(null)} title={b.name} size="modal-peek"><Panel part={shown}/></Modal>}
    {sees && card?.project_id && <Modal open onClose={() => setSees(false)} title={`What the client sees: ${card.title}`} size="modal-task"><div className="modal-body"><ProjectPortal id={card.project_id}/></div></Modal>}
    {story && got && <StoryView order={[b.id]} start={b.id} brands={storyBrands([{ ...got[0].find(q => q.id === b.id), active: true }], got[1], got[2], tasks)} base={base} admin={admin} onClose={() => setStory(false)}/>}
    {sheet}</div>;
};
