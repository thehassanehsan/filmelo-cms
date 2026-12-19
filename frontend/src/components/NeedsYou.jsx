import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../utils/api';
import { useWorkspace } from '../context/WorkspaceContext';
import { Check, Redo } from '../lib/icons';
import { KINDS, kindStyle } from '../lib/kinds';
import { play } from '../lib/sound';
import { byPriority, dueDay, prettyDay, tasksChanged, today, workDay } from '../lib/tasks';
import { pointOf } from '../lib/useTasks';
import { BrandFace } from './BrandFace';
import { Buddy } from './Buddy';
import { WhoButton } from './Give';
import { dueWords, isLate, isOpen } from './TaskLine';
import { PrivateTag, toast } from './ui';

const soonest = (a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9') || byPriority(a, b), row = (t) => ({ key: t.id, t });
const when = (s) => s.days === 0 ? 'goes out today' : s.days === 1 ? 'goes out tomorrow' : `goes out ${prettyDay(s.date, { weekday: 'long' })}`;

// Everything that needs this person, sorted into at most four piles. Nothing sits in two of them.
export const needs = ({ tasks, coming, brands, user }) => {
  const admin = user.role === 'admin', now = today(), open = tasks.filter(isOpen), mine = open.filter(t => t.assigned_to === user.id), posts = coming.filter(s => !s.ready && brands.some(b => b.id === s.brand_id)).map(s => ({ key: `${s.brand_id}${s.date}`, s, brand: brands.find(b => b.id === s.brand_id) }));
  const get = { id: 'posting', label: 'Get ready', do: 'These brands post soon and have no video yet. Tap Ready once there is one.', none: 'Every coming post has its video.', list: posts };
  if (!admin) {
    const due = mine.filter(t => t.status !== 'review' && workDay(t) && workDay(t) <= now).sort(soonest);
    return [{ id: 'due', label: 'Do today', do: 'Tap the box when it’s done, or open it to send it for review.', none: 'Nothing is due today.', list: due.map(row) }, { id: 'tasks', label: 'Up next', quiet: true, do: 'Nothing to rush. Soonest first.', none: 'Nothing else is waiting.', list: mine.filter(t => t.status !== 'review' && !due.includes(t)).sort(soonest).map(row) }, get];
  }
  const review = open.filter(t => t.status === 'review').sort(soonest), rest = open.filter(t => t.status !== 'review'), nobody = rest.filter(t => !t.assigned_to).sort(soonest);
  return [{ id: 'review', label: 'Review', do: 'Watch it, then approve it or send it back.', none: 'Nothing to review.', list: review.map(row) },
    { id: 'due', label: 'Due', do: 'Late or due today. Tap the box when it’s done, or the person to hand it over.', none: 'Nothing is late or due today.', list: rest.filter(t => t.assigned_to && workDay(t) && workDay(t) <= now).sort(soonest).map(row) },
    get, { id: 'nobody', label: 'Assign', do: 'Nobody has these yet. Give each one to someone.', none: 'Everything has a person.', list: nobody.map(row) }];
};

// One pile at a time, and one obvious thing to do with each row
export const NeedsYou = ({ groups, setStatus, admin }) => {
  const { setTaskId } = useWorkspace(), [pick, setPick] = useState(null), [all, setAll] = useState(false), [gone, setGone] = useState([]);
  const live = groups.map(g => ({ ...g, list: g.list.filter(x => !gone.includes(x.key)) })), now = live.find(g => g.id === pick) || live.find(g => g.list.length && !g.quiet) || live.find(g => g.list.length) || live[0];
  const ready = async (x) => {
    setGone(o => [...o, x.key]); play('stage', 3); const say = (v) => api.put(`/posting/${x.s.brand_id}/${x.s.date}`, { checks: { ready: v } }).then(tasksChanged), back = () => setGone(o => o.filter(k => k !== x.key));
    try { await say(true); toast.success(`${x.brand.name} is ready`, { label: 'Undo', run: () => { back(); say(false); } }); } catch (e) { back(); toast.error(e.message); }
  };
  if (!live.some(g => g.list.length)) return <section className="needs clear" aria-label="Needs you"><Buddy mood="cheer" size={84}/><div><h2>All clear</h2><p>Nothing to review, nothing late, and every coming post has its video.</p></div></section>;
  return <section className="needs" aria-label="Needs you" style={kindStyle(now.id)}>
    <nav aria-label="What needs you">{live.map(g => { const { icon: Icon } = KINDS[g.id]; return <button key={g.id} style={kindStyle(g.id)} aria-pressed={g === now} className={g.list.length ? '' : 'nil'} onClick={() => { setPick(g.id); setAll(false); }}><Icon size={26}/><span>{g.label}</span><b>{g.list.length || <Check size={20} strokeWidth={4} aria-label="None"/>}</b></button>; })}</nav>
    <div className="needs-body" key={now.id}><p>{now.list.length ? now.do : now.none}</p>
      <ul><AnimatePresence initial={false}>{now.list.slice(0, all ? 60 : 5).map(x => { const t = x.t; return <motion.li key={x.key} layout="position" exit={{ opacity: 0, x: 70 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
        {t ? <>{['due', 'tasks'].includes(now.id) && <button className="tick" data-quiet aria-label={`Mark ${t.title} done`} onClick={e => setStatus(t, 'done', pointOf(e))}><Check size={16} strokeWidth={3.5}/></button>}
          <button className="now-task" onClick={() => setTaskId(t.id)}><b>{t.title}<PrivateTag on={t.is_private}/></b><small className={isLate(t) ? 'late' : ''}>{[t.client_name, now.id === 'review' && t.assignee_name && `made by ${t.assignee_name.split(' ')[0]}`, (now.id !== 'review' || isLate(t)) && dueWords(t)].filter(Boolean).join(' · ') || 'No date'}</small></button>
          {now.id === 'review' ? <span className="needs-do"><button className="rv no" data-quiet onClick={e => setStatus(t, 'in_progress', pointOf(e))} aria-label={`${t.title} needs changes`}><Redo size={18}/><span>Send back</span></button><button className="rv yes" data-quiet onClick={e => setStatus(t, 'done', pointOf(e))} aria-label={`Approve ${t.title}`}><Check size={18} strokeWidth={3.5}/><span>Approve</span></button></span> : admin && <WhoButton t={t}/>}</>
          : <><BrandFace brand={x.brand} size={46}/><span className="now-task"><b>{x.brand.name}</b><small className={x.s.days < 2 ? 'late' : ''}>{when(x.s)}</small></span><button className="rv yes" data-quiet onClick={() => ready(x)} aria-label={`${x.brand.name} is ready`}><Check size={18} strokeWidth={3.5}/><span>Ready</span></button></>}</motion.li>; })}</AnimatePresence></ul>
      {now.list.length > 5 && <button className="few-more" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${now.list.length}`}</button>}</div>
  </section>;
};
