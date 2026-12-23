import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { Spinner, toast } from '../components/ui';
import { TaskCard } from '../components/TaskCard';
import { DragBoard, DropZone } from '../components/DragBoard';
import { Few } from '../components/Fold';
import { addDays, byPriority, prettyDay, toDate, today, workDay } from '../lib/tasks';
import { isOpen } from '../components/TaskLine';
import { pointOf, useTasks } from '../lib/useTasks';
import { useWorkspace } from '../context/WorkspaceContext';

const monday = (key) => addDays(key, -((toDate(key).getDay() + 6) % 7));
const count = (l) => { const n = l.filter(isOpen).length; return n ? `${n} to do` : l.length ? 'All done' : 'Free'; };

// The week read like a list: today first, then each day under it. Whatever has no day waits at the end.
export const PlannerPage = () => {
  const { user } = useAuth(), isAdmin = user.role === 'admin', { tasks, loading, setStatus, plan } = useTasks(), now = today();
  const [start, setStart] = useState(monday(now)), [team, setTeam] = useState(null), [past, setPast] = useState(false), { setTaskId } = useWorkspace();
  const mine = tasks.filter(t => t.assigned_to === user.id), showTeam = isAdmin && (team ?? (!loading && mine.length === 0)), list = isAdmin && !showTeam ? mine : tasks.filter(t => t.assigned_to);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)), here = start === monday(now), sort = (a, b) => !isOpen(a) - !isOpen(b) || byPriority(a, b);
  const on = (d) => list.filter(t => workDay(t) === d && (d >= now || !isOpen(t))).sort(sort), late = here ? list.filter(t => isOpen(t) && workDay(t) && workDay(t) < now).sort(byPriority) : [], loose = list.filter(t => isOpen(t) && !workDay(t)).sort(byPriority), before = days.filter(d => d < now), gone = before.reduce((n, d) => n + on(d).length, 0);
  const toggle = (t, e) => setStatus(t, isOpen(t) ? 'done' : 'todo', pointOf(e));
  const put = async (t, day) => { if (workDay(t) === day) return; await plan(t, day); toast.success(`Planned for ${day === now ? 'today' : prettyDay(day)}`); };
  const drop = (t, zone) => zone === 'tray' ? plan(t, null) : put(t, String(zone).replace('day:', ''));
  const card = (t, pick) => <div key={t.id} className="wk-card"><TaskCard task={t} onOpen={x => setTaskId(x.id)} onToggle={toggle}/>{pick && <label className="wk-pick"><span className="sr-only">Choose a day for {t.title}</span><select value="" onChange={e => put(t, e.target.value)}><option value="" disabled>Choose a day</option>{Array.from({ length: 10 }, (_, i) => addDays(now, i)).map((d, i) => <option key={d} value={d}>{i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : prettyDay(d, { weekday: 'long', day: 'numeric', month: 'short' })}</option>)}</select></label>}</div>;
  const row = (d) => { const items = on(d); return <DropZone key={d} id={`day:${d}`} className={`wk-day ${d === now ? 'is-today' : ''} ${items.length ? '' : 'free'}`} role="region" aria-label={prettyDay(d)}>
    <header><h3>{d === now ? 'Today' : d === addDays(now, 1) ? 'Tomorrow' : prettyDay(d, { weekday: 'long' })}</h3><small>{prettyDay(d, d === now || d === addDays(now, 1) ? undefined : { day: 'numeric', month: 'short' })}</small><b>{count(items)}</b></header>{items.length > 0 && <div className="wk-cards"><Few n={8}>{items.map(t => card(t))}</Few></div>}</DropZone>; };
  if (loading) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return <div className="planner-page"><DragBoard onDrop={drop}>
    <div className="wk-top"><h2>{here ? 'This week' : `${prettyDay(start, { day: 'numeric', month: 'short' })} to ${prettyDay(days[6], { day: 'numeric', month: 'short' })}`}</h2>
      {isAdmin && <div className="pick-one" role="group" aria-label="Whose tasks"><button aria-pressed={showTeam} onClick={() => setTeam(true)}>Everyone</button><button aria-pressed={!showTeam} onClick={() => setTeam(false)}>Only mine</button></div>}
      <div className="week-go"><button onClick={() => setStart(addDays(start, -7))} aria-label="Previous week"><ChevronLeft size={20}/></button>{!here && <button onClick={() => setStart(monday(now))}>This week</button>}<button onClick={() => setStart(addDays(start, 7))} aria-label="Next week"><ChevronRight size={20}/></button></div></div>
    <div className="wk">
      {late.length > 0 && <section className="wk-day late" aria-label="Late"><header><h3>Late</h3><small>Finish these first, or choose a new day</small><b>{late.length}</b></header><div className="wk-cards"><Few n={4}>{late.map(t => card(t, true))}</Few></div></section>}
      {days.filter(d => d >= now || !here).map(row)}
      <DropZone id="tray" className="wk-day none" role="region" aria-label="No day yet"><header><h3>No day yet</h3><small>Choose a day, or drag one up</small><b>{loose.length || 'None'}</b></header>{loose.length > 0 && <div className="wk-cards"><Few n={8}>{loose.map(t => card(t, true))}</Few></div>}</DropZone>
      {here && gone > 0 && <button className="wk-past" aria-expanded={past} onClick={() => setPast(!past)}>Finished earlier this week<b>{gone}</b><ChevronDown size={18}/></button>}
      {here && past && before.filter(d => on(d).length).map(row)}
    </div></DragBoard></div>;
};
