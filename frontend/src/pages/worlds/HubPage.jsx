import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, CalendarCheck, Check, Crew, Plus } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { whileAway } from '../../lib/payday';
import { BrandProgress, PostingSoon, ToReview } from '../../components/HomeBits';
import { useGet } from '../../lib/useGet';
import { artUrl } from '../../lib/art';
import { worlds } from '../../lib/worlds';
import { byPriority, dueDay, today, workDay } from '../../lib/tasks';
import { doneCount } from '../../lib/posting';
import { pointOf, useTasks } from '../../lib/useTasks';
import { many } from '../../lib/worldData';
import { AlertInvite } from '../../components/AlertSwitch';
import { WhoButton } from '../../components/Give';
import { LiveStrip } from '../../components/LiveStrip';
import { Buddy, nightTime } from '../../components/Buddy';
import { dueWords, isLate, isOpen } from '../../components/TaskLine';
import { greeting } from '../../components/ui';

const COVER = { work: 'dunes', team: 'night', admin: 'pier' }, STICKER = { work: 'play', team: 'plane', admin: 'coins' }, SHOW = 4;

// Home: what matters today, then the doors
export const HubPage = () => {
  const { user } = useAuth(), { setTaskId, setPanel } = useWorkspace(), admin = user.role === 'admin', base = admin ? '/admin' : '/professional', now = today();
  const { tasks, loading, setStatus } = useTasks(), post = useGet([`/posting?from=${now}&days=1`]), month = useGet(['/posting/coming', '/brands/progress', '/brands']);
  const [cheer, setCheer] = useState(false);
  useEffect(() => { let id; const f = () => { setCheer(true); clearTimeout(id); id = setTimeout(() => setCheer(false), 2400); }; addEventListener('fm:cheer', f); return () => { removeEventListener('fm:cheer', f); clearTimeout(id); }; }, []);

  useEffect(() => { if (!loading) whileAway(tasks, user); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = tasks.filter(isOpen), mine = open.filter(t => t.assigned_to === user.id), list = admin && !mine.length ? open : mine, everyone = admin && list === open;
  const due = list.filter(t => workDay(t) && workDay(t) <= now).sort((a, b) => isLate(b) - isLate(a) || (dueDay(a) || '9').localeCompare(dueDay(b) || '9') || byPriority(a, b)), late = due.filter(isLate).length;
  const soon = due.length ? [] : list.filter(t => workDay(t) > now).sort((a, b) => workDay(a).localeCompare(workDay(b))).slice(0, 3), rows = due.length ? due : soon;
  const review = admin ? open.filter(t => t.status === 'review').sort((a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9')) : [], nobody = admin ? open.filter(t => !t.assigned_to).length : 0;
  const slots = (post?.[0].slots || []).filter(s => s.status !== 'skipped' && s.planned), left = slots.filter(s => doneCount(s, post[0].checklist) < post[0].checklist.length).length;
  const mood = cheer ? 'cheer' : late ? 'worry' : nightTime() ? 'sleep' : 'happy';
  const line = loading ? 'One second' : cheer ? 'Nice one!' : late ? `${late} ${late === 1 ? 'is' : 'are'} late. Let’s sort ${late === 1 ? 'it' : 'them'} out.` : due.length ? `${many(due.length, 'thing')} for today.` : 'Today is clear.';
  const say = { work: open.length ? many(open.length, 'open task') : 'Nothing open', team: !admin ? 'Chat, reports and your pay' : nobody ? `${many(nobody, 'task needs', 'tasks need')} a person` : 'Everyone has their work', admin: late ? `${late} running late` : 'Everything on time' };
  return (
    <div className="hub">
      <header className="hub-hi"><Buddy mood={mood} size={96}/><div><h1>{greeting(user.name)}</h1><p className="hub-say" key={line}>{line}</p></div></header>
      {month && <LiveStrip tasks={tasks} month={month[1]} brands={month[2]} coming={month[0]} base={base} open={setTaskId}/>}
      <AlertInvite/>
      {month && <PostingSoon coming={month[0]} brands={month[2]} base={base}/>}
      <div className={`hub-cols ${admin ? 'three' : ''}`}>
        <section className="today-box" aria-label="Today">
          <header><h2>{due.length || !soon.length ? 'Today' : 'Coming up'}</h2>{admin && <button className="now-add" onClick={() => setPanel('create')}><Plus size={17} strokeWidth={3}/> New task</button>}</header>
          <ul><AnimatePresence initial={false}>{rows.slice(0, SHOW).map(t => (
            <motion.li key={t.id} layout="position" exit={{ opacity: 0, x: 60 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }} className={isLate(t) ? 'is-late' : ''}>
              <button className="tick" data-quiet aria-label={`Mark ${t.title} done`} onClick={e => setStatus(t, 'done', pointOf(e))}><Check size={15} strokeWidth={3.5}/></button>
              <button className="now-task" onClick={() => setTaskId(t.id)}><b>{t.title}</b><small>{[t.client_name, dueWords(t)].filter(Boolean).join(' · ') || 'For today'}</small></button>{everyone && <WhoButton t={t}/>}</motion.li>))}</AnimatePresence></ul>
          {!loading && !rows.length && <p className="now-none">Nothing is waiting for {admin ? 'anyone' : 'you'}.</p>}
          {rows.length > SHOW && <Link to={`${base}/today`} className="now-link">All {rows.length} <ArrowRight size={16}/></Link>}
          {slots.length > 0 && left > 0 && <Link to={`${base}/posting`} className="now-link"><CalendarCheck size={18}/>Posting day, {left} to finish <ArrowRight size={16}/></Link>}
          {nobody > 0 && <Link to={`${base}/crew?open=nobody`} className="now-link"><Crew size={18}/>{many(nobody, 'task needs', 'tasks need')} a person <ArrowRight size={16}/></Link>}
        </section>
        {admin && <ToReview list={review} setStatus={setStatus} base={base}/>}
        {month && <BrandProgress month={month[1]} brands={month[2]} base={base}/>}
        <nav className="doors" aria-label="Where to">{worlds(user.role, user.is_super).map((d, i) => (
          <Link key={d.key} to={d.to} data-w={d.key} data-quiet className="door" style={{ '--i': i, '--pic': `url(/scenes/${COVER[d.key]}-m.webp)` }}>
            <span className="door-pic" aria-hidden="true"/><img className="door-art" src={artUrl(STICKER[d.key])} alt="" draggable="false"/><span className="door-text"><b>{d.label}</b><small>{loading ? ' ' : say[d.key]}</small></span></Link>))}</nav>
      </div>
    </div>
  );
};
