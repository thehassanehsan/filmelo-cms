import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { whileAway } from '../../lib/payday';
import { play } from '../../lib/sound';
import { addDays, tasksChanged, today } from '../../lib/tasks';
import { ShootSoon } from '../../components/ShootSheet';
import { useGet } from '../../lib/useGet';
import { useTasks } from '../../lib/useTasks';
import { AlertInvite, CharacterInvite } from '../../components/AlertSwitch';
import { Buddy } from '../../components/Buddy';
import { BrandProgress } from '../../components/HomeBits';
import { NeedCard } from '../../components/feed/FeedCard';
import { StoryRow, StoryView } from '../../components/feed/Stories';
import { needs } from '../../components/NeedsYou';
import { isOpen } from '../../components/TaskLine';
import { Wall } from '../../components/Wall';
import { Spinner, greeting, toast } from '../../components/ui';

const ORDER = ['review', 'due', 'posting', 'nobody', 'tasks'], N = 8;
// What the stories row and the profiles know about each brand
export const storyBrands = (brands, month, coming, tasks) => brands.filter(b => b.active).map(b => {
  const p = month.find(m => m.brand_id === b.id), soon = coming.find(s => s.brand_id === b.id), open = tasks.filter(t => isOpen(t) && t.client_id && t.client_id === b.client_id), nobody = open.filter(t => !t.assigned_to).length;
  return { ...b, p, soon, open, nobody, need: (soon && !soon.ready ? 4 - soon.days : 0) + (b.flag ? 2 : 0) + open.filter(t => t.status === 'review').length + (nobody ? 1 : 0) };
});

// Home as a feed: brands on top, then what needs you, one thing at a time
export const FeedHome = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), admin = user.role === 'admin', base = admin ? '/admin' : '/professional';
  const { tasks, loading, setStatus } = useTasks(), got = useGet(['/posting/coming', '/brands/progress', '/brands']), shoots = useGet([`/shoots?from=${today()}&to=${addDays(today(), 1)}`])?.[0], [story, setStory] = useState(null), [n, setN] = useState(N), [gone, setGone] = useState([]);
  useEffect(() => { if (!loading) whileAway(tasks, user); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps
  const shut = useCallback(() => setStory(null), []);
  if (loading || !got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const [coming, month, brands] = got, list = storyBrands(brands, month, coming, tasks), of = (id) => brands.find(b => b.client_id && b.client_id === id);
  const feed = needs({ tasks, coming, brands, user }).sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id)).flatMap(g => g.list.map(x => ({ kind: g.id, x: x.t ? { ...x, brand: of(x.t.client_id) } : x }))).filter(f => !gone.includes(f.x.key)), must = feed.filter(f => f.kind !== 'tasks').length;
  const ready = async (x) => {
    const say = (v) => api.put(`/posting/${x.s.brand_id}/${x.s.date}`, { checks: { ready: v } }).then(tasksChanged), back = () => setGone(o => o.filter(k => k !== x.key));
    setTimeout(() => setGone(o => [...o, x.key]), 420); play('stage', 3);
    try { await say(true); toast.success(`${x.brand.name} is ready`, { label: 'Undo', run: () => { back(); say(false); } }); } catch (e) { setTimeout(back, 430); toast.error(e.message); }
  };
  return <div className="ig-home"><Wall brands={brands} month={month}><h1>{greeting(user.name)}</h1></Wall><div className="ig-col">
    <StoryRow brands={list} onNew={admin ? () => setPanel('create') : null} onOpen={(order, start) => setStory({ order, start })}/>
    <header className="ig-now-head"><h2 className="ig-now">Tasks</h2><p>{must ? 'What to do next, one at a time. Start at the top.' : 'Nothing needs you right now.'}</p></header>
    <CharacterInvite user={user}/><AlertInvite/><ShootSoon list={shoots} base={base} now={today()}/>
    <div className="ig-feed"><AnimatePresence initial={false}>{feed.slice(0, n).map(f => <motion.div key={f.x.key} layout="position" exit={{ opacity: 0, scale: .9 }} transition={{ duration: .22 }}><NeedCard {...f} admin={admin} base={base} setStatus={setStatus} ready={ready}/></motion.div>)}</AnimatePresence>
      {feed.length > n ? <button className="ig-btn wide" onClick={() => setN(n + N)}>Show {Math.min(N, feed.length - n)} more</button> : <div className="ig-end"><Buddy mood="cheer" size={92}/><h2>You’re all caught up</h2><p>{feed.length ? 'That’s everything that needs you.' : 'Nothing needs you right now.'}</p></div>}</div></div>
    <aside className="ig-aside"><BrandProgress month={month} brands={brands} base={base}/></aside>
    {story && <StoryView {...story} brands={list} base={base} admin={admin} onClose={shut}/>}</div>;
};
