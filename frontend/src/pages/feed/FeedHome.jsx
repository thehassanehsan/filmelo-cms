import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { whileAway } from '../../lib/payday';
import { play } from '../../lib/sound';
import { tasksChanged } from '../../lib/tasks';
import { useGet } from '../../lib/useGet';
import { useTasks } from '../../lib/useTasks';
import { AlertInvite } from '../../components/AlertSwitch';
import { Buddy } from '../../components/Buddy';
import { BrandProgress } from '../../components/HomeBits';
import { NeedCard, PostedCard } from '../../components/feed/FeedCard';
import { StoryRow, StoryView } from '../../components/feed/Stories';
import { WhoIsOn } from '../../components/feed/WhoIsOn';
import { needs } from '../../components/NeedsYou';
import { isOpen } from '../../components/TaskLine';
import { Spinner, toast } from '../../components/ui';

const ORDER = ['review', 'due', 'posting', 'nobody', 'tasks'], N = 8;
// What the stories row and the profiles know about each brand
export const storyBrands = (brands, month, coming, tasks) => brands.filter(b => b.active).map(b => {
  const p = month.find(m => m.brand_id === b.id), soon = coming.find(s => s.brand_id === b.id), open = tasks.filter(t => isOpen(t) && t.client_id && t.client_id === b.client_id), nobody = open.filter(t => !t.assigned_to).length;
  return { ...b, p, soon, open, nobody, need: (soon && !soon.ready ? 4 - soon.days : 0) + (b.flag ? 2 : 0) + open.filter(t => t.status === 'review').length + (nobody ? 1 : 0) };
});

const Out = ({ base }) => {
  const got = useGet(['/posts']), [n, setN] = useState(N);
  if (!got) return <div className="center-pad"><Spinner/></div>;
  const { posts, brands } = got[0], list = posts.filter(p => /reel|video/i.test(p.type)), all = list.length ? list : posts;
  if (!all.length) return <p className="ig-none">Nothing has gone out this month yet.</p>;
  return <>{all.slice(0, n).map(p => { const b = brands.find(x => x.id === p.brand_id); return b && <PostedCard key={p.id} p={p} brand={b} base={base}/>; })}{all.length > n ? <button className="ig-btn wide" onClick={() => setN(n + N)}>Show more</button> : <Link className="ig-btn wide" to={`${base}/posted`}>See every month</Link>}</>;
};

// Home as a feed: brands on top, then one thing at a time
export const FeedHome = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), admin = user.role === 'admin', base = admin ? '/admin' : '/professional';
  const { tasks, loading, setStatus } = useTasks(), got = useGet(['/posting/coming', '/brands/progress', '/brands']), [tab, setTab] = useState('you'), [story, setStory] = useState(null), [n, setN] = useState(N), [gone, setGone] = useState([]);
  useEffect(() => { if (!loading) whileAway(tasks, user); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = useCallback(() => setStory(null), []);
  if (loading || !got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const [coming, month, brands] = got, list = storyBrands(brands, month, coming, tasks), of = (id) => brands.find(b => b.client_id && b.client_id === id);
  const feed = needs({ tasks, coming, brands, user }).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).flatMap(g => g.list.map(x => ({ kind: g.id, x: x.t ? { ...x, brand: of(x.t.client_id) } : x }))).filter(f => !gone.includes(f.x.key)), must = feed.filter(f => f.kind !== 'tasks').length, making = tasks.filter(t => t.status === 'in_progress').length;
  const ready = async (x) => {
    const say = (v) => api.put(`/posting/${x.s.brand_id}/${x.s.date}`, { checks: { ready: v } }).then(tasksChanged), back = () => setGone(o => o.filter(k => k !== x.key));
    setTimeout(() => setGone(o => [...o, x.key]), 420); play('stage', 3);
    try { await say(true); toast.success(`${x.brand.name} is ready`, { label: 'Undo', run: () => { back(); say(false); } }); } catch (e) { setTimeout(back, 430); toast.error(e.message); }
  };
  return <div className="ig-home"><div className="ig-col">
    <StoryRow brands={list} onNew={admin ? () => setPanel('create') : null} onOpen={(order, start) => setStory({ order, start })}/>
    <div className="ig-tabs" role="group" aria-label="What to show">{[['you', 'For you', must], ['now', 'Being made', making], ['out', 'Posted', null]].map(([k, l, c]) => <button key={k} aria-pressed={tab === k} onClick={() => { setTab(k); setN(N); }}>{l}{c > 0 && <b>{c}</b>}</button>)}</div>
    <AlertInvite/>
    {tab === 'you' && <div className="ig-feed"><AnimatePresence initial={false}>{feed.slice(0, n).map(f => <motion.div key={f.x.key} layout="position" exit={{ opacity: 0, scale: .9 }} transition={{ duration: .22 }}><NeedCard {...f} admin={admin} base={base} setStatus={setStatus} ready={ready}/></motion.div>)}</AnimatePresence>
      {feed.length > n ? <button className="ig-btn wide" onClick={() => setN(n + N)}>Show {Math.min(N, feed.length - n)} more</button> : <div className="ig-end"><Buddy mood="cheer" size={92}/><h2>You’re all caught up</h2><p>{feed.length ? 'That’s everything that needs you.' : 'Nothing needs you right now.'}</p><button className="ig-btn" onClick={() => { setTab('out'); window.scrollTo(0, 0); }}>See what went out</button></div>}</div>}
    {tab === 'now' && <WhoIsOn tasks={tasks} brands={brands} base={base}/>}
    {tab === 'out' && <div className="ig-feed"><Out base={base}/></div>}</div>
    <aside className="ig-aside"><BrandProgress month={month} brands={brands} base={base}/></aside>
    {story && <StoryView {...story} brands={list} base={base} admin={admin} onClose={shut}/>}</div>;
};
