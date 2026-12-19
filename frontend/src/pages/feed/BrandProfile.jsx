import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { CalendarCheck, ChevronLeft, ChevronRight, ExternalLink, GridNine, Instagram, Play, Plus, Videos as VideosIcon } from '../../lib/icons';
import { KINDS, kindStyle } from '../../lib/kinds';
import { daysText } from '../../lib/posting';
import { COLS, tasksChanged, toDate } from '../../lib/tasks';
import { useGet } from '../../lib/useGet';
import { useTasks } from '../../lib/useTasks';
import { homePath } from '../../lib/worlds';
import { BrandFace } from '../../components/BrandFace';
import { Panel } from '../../components/Fold';
import { GiveAll } from '../../components/Give';
import { HideButton } from '../../components/HideButton';
import { PostSheet, big } from '../../components/PostLine';
import { StoryView } from '../../components/feed/Stories';
import { Poster } from '../../components/feed/Poster';
import { Modal, PrivateTag, Spinner, toast } from '../../components/ui';
import { storyBrands } from './FeedHome';

const PostedGrid = ({ b }) => {
  const [month, setMonth] = useState(''), [open, setOpen] = useState(null), got = useGet([`/posts?brand=${b.id}${month ? `&month=${month}` : ''}`]);
  if (!got) return <div className="center-pad"><Spinner/></div>;
  const d = got[0], at = d.months.findIndex(m => m.month === d.month), older = d.months[at + 1], newer = d.months[at - 1], n = d.posts.filter(p => /reel|video/i.test(p.type)).length;
  if (!d.months.length) return <p className="ig-none">Nothing has gone out yet.</p>;
  return <><div className="ig-month"><button className="ig-icon" disabled={!older} onClick={() => setMonth(older.month)} aria-label="Earlier month"><ChevronLeft size={24}/></button><h3>{toDate(`${d.month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}<small>{n} {n === 1 ? 'video' : 'videos'}, {d.posts.length} posts</small></h3><button className="ig-icon" disabled={!newer} onClick={() => setMonth(newer.month)} aria-label="Later month"><ChevronRight size={24}/></button></div>
    <div className="ig-grid">{d.posts.map(p => { const text = String(p.caption || p.type).split('\n').find(s => s.trim()) || p.type; return <button key={p.id} onClick={() => setOpen(p)} aria-label={text}><Poster small brand={b} title={text} seed={p.id} src={p.picture}/>{p.stats?.views > 0 && <i><Play size={14}/> {big(p.stats.views)}</i>}</button>; })}</div>{open && <PostSheet p={open} brand={b} onClose={() => setOpen(null)}/>}</>;
};

// A brand like a profile: who they are, the numbers, then a grid
export const BrandProfile = ({ x, list, sheet }) => {
  const { b, setB } = x, { user } = useAuth(), { setTaskId, setPanel } = useWorkspace(), admin = user.role === 'admin', base = homePath(user.role), [params, setParams] = useSearchParams(), [part, setPart] = useState(() => list.find(f => f.props.id === params.get('open') && !['month', 'posted', 'posting'].includes(f.props.id))?.props.id || null), [story, setStory] = useState(false);
  const { tasks } = useTasks(), got = useGet(['/brands', '/brands/progress', '/posting/coming', '/board']), want = params.get('tab') || { posted: 'posted', posting: 'posting' }[params.get('open')] || 'videos', tab = want === 'posted' && !b.linked ? 'videos' : want;
  const m = got?.[1].find(p => p.brand_id === b.id), cards = got?.[3].lists.find(l => l.brand?.id === b.id)?.cards.filter(c => c.project_id && c.videos > 0) || [], [pick, setPick] = useState(null), card = cards.find(c => c.id === (pick || m?.project?.card_id)) || cards[0], vids = card ? tasks.filter(t => t.project_id === card.project_id) : [];
  const more = list.filter(f => !['month', 'posted', 'posting'].includes(f.props.id)), shown = list.find(f => f.props.id === part), posting = list.find(f => f.props.id === 'posting');
  const add = async () => { try { let project = card?.project_id; if (!project) { const c = await api.post('/board/cards', { title: `Project ${new Date().toLocaleDateString('en-GB', { month: 'long' })}`, list: b.id }); const title = 'First video', r = await api.post(`/board/cards/${c.id}/videos`, { title }); tasksChanged(); setTaskId(r.video_list[0].id); return; } setPanel({ create: { project_id: project } }); } catch (e) { toast.error(e.message); } };
  const tabs = [['videos', 'Videos', GridNine], ...(b.linked ? [['posted', 'Posted', VideosIcon]] : []), ['posting', 'Posting', CalendarCheck]];
  return <div className="ig-profile">
    <section className="ig-who"><button className={`story-ring big ${b.active ? '' : 'seen'}`} onClick={() => b.active && setStory(true)} aria-label={`${b.name} story`}><BrandFace brand={b} size={96}/></button>
      <div><h1>{b.name}<PrivateTag on={b.is_private}/></h1><dl><div><dd>{m?.total ? `${m.edited}/${m.total}` : 0}</dd><dt>edited</dt></div>{b.linked && <div><dd>{m?.videos ?? 0}</dd><dt>posted this month</dt></div>}{b.followers > 0 && <div><dd>{big(b.followers)}</dd><dt>followers</dt></div>}</dl></div></section>
    <div className="ig-bio"><p>{[b.industry, b.deliver].filter(Boolean).join(' · ')}</p><p>Posts {daysText(b.posting_days)}</p><p className="ig-links">{b.ig && <a href={`https://www.instagram.com/${b.ig}/`} target="_blank" rel="noopener noreferrer"><Instagram size={17}/> {b.ig}</a>}{b.website && <a href={b.website} target="_blank" rel="noopener noreferrer">Website <ExternalLink size={14}/></a>}</p></div>
    {b.flag && <div className="ig-flag"><b>Needs you</b><p>{b.flag}</p><button className="ig-btn" onClick={async () => { try { const r = await api.put(`/brands/${b.id}`, { flag: null }); setB(o => ({ ...o, ...r, projects: o.projects })); tasksChanged(); } catch (e) { toast.error(e.message); } }}>It’s sorted</button></div>}
    {admin && <div className="ig-own"><button className="ig-btn main" onClick={add}><Plus size={17} strokeWidth={3}/> New video</button><button className="ig-btn" onClick={() => setPart('details')}>Edit brand</button>{'is_hidden' in b && <HideButton kind={b.client_id ? 'client' : 'brand'} id={b.client_id || b.id} item={{ is_hidden: b.is_private, id: b.id }} name={b.name} onChange={h => setB(o => ({ ...o, is_private: h, is_hidden: h }))}/>}</div>}
    {more.length > 0 && <nav className="stories highlights" aria-label="More about this brand">{more.map(({ props: p }) => { const { icon: I } = KINDS[p.id] || KINDS.more; return <button key={p.id} onClick={() => setPart(p.id)}><span className="story-ring hl" style={kindStyle(p.id)}><i><I size={28}/></i></span><small>{p.label}</small></button>; })}</nav>}
    <div className="ig-tabs icons" role="group" aria-label="Show">{tabs.map(([k, l, I]) => <button key={k} aria-pressed={tab === k} onClick={() => setParams({ tab: k }, { replace: true, preventScrollReset: true })}><I size={21}/> {l}</button>)}</div>
    {tab === 'videos' && <>{(cards.length > 1 || card?.nobody > 0) && <div className="ig-chips">{cards.length > 1 && cards.slice(0, 8).map(c => <button key={c.id} aria-pressed={c.id === card.id} onClick={() => setPick(c.id)}>{c.title}</button>)}{admin && card?.nobody > 0 && <GiveAll card={card.id} n={card.nobody}/>}</div>}
      {vids.length || admin ? <div className="ig-grid">{vids.map(t => { const mine = admin || t.assigned_to === user.id; return <button key={t.id} disabled={!mine} onClick={() => setTaskId(t.id)} aria-label={`${t.title}, ${COLS.find(c => c.key === t.status).label}`}><Poster small brand={b} title={t.title} seed={t.id}/><i className={`vid-stage s-${t.status}`}>{COLS.find(c => c.key === t.status).label}</i><em>{t.assignee_name ? t.assignee_name.split(' ')[0] : 'Nobody yet'}</em></button>; })}{admin && <button className="ig-add" onClick={add}><Plus size={34}/><span>Add a video</span></button>}</div> : <p className="ig-none">Nothing here for you yet.</p>}</>}
    {tab === 'posted' && <PostedGrid b={b}/>}
    {tab === 'posting' && posting && <div className="ig-posting">{posting.props.children}</div>}
    {shown && <Modal open onClose={() => setPart(null)} title={b.name} size="modal-peek"><Panel part={shown}/>{shown.props.id === 'trello' && <div className="card-end"><Link className="btn btn-secondary" to={`${base}/trello`}>Open the board</Link></div>}</Modal>}
    {story && got && <StoryView order={[b.id]} start={b.id} brands={storyBrands([{ ...got[0].find(q => q.id === b.id), active: true }], got[1], got[2], tasks)} base={base} admin={admin} onClose={() => setStory(false)}/>}
    {sheet}</div>;
};
