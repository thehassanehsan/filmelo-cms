import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, ChevronDown, Plus, Search, X } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useFeed } from '../../lib/look';
import { FeedTasks } from '../feed/FeedTasks';
import { useGet } from '../../lib/useGet';
import { COLS, byPriority, dueDay } from '../../lib/tasks';
import { pointOf, useTasks } from '../../lib/useTasks';
import { Buddy } from '../../components/Buddy';
import { DragBoard, DropZone } from '../../components/DragBoard';
import { Few } from '../../components/Fold';
import { useNarrow } from '../../components/MindMap';
import { TaskCard } from '../../components/TaskCard';
import { TaskLine, dueWords, isLate, isOpen } from '../../components/TaskLine';
import { nextStep } from '../../components/TaskSheet';
import { WhoButton } from '../../components/Give';
import { Avatar, Spinner } from '../../components/ui';

const order = (k) => k === 'done' ? (a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')) : (a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9') || byPriority(a, b);
const EMPTY = { todo: 'Nothing waiting.', in_progress: 'Nobody is on anything right now.', review: 'Nothing to look at.', done: 'Finished work lands here.' };

// On a phone: one stage at a time, and one button that moves a task along
const Row = ({ t, admin, onOpen, onMove }) => { const next = nextStep(t, admin); return (
  <div className={`task-line ${isOpen(t) ? '' : 'is-done'}`}><WhoButton t={t}/><button className="task-line-main" onClick={() => onOpen(t.id)}><span><b>{t.title}</b><small className={isLate(t) ? 'late' : ''}>{[t.client_name, isOpen(t) && dueWords(t)].filter(Boolean).join(' · ') || t.assignee_name || 'Nobody yet'}</small></span></button>
    {next && <button className="task-line-next" data-quiet onClick={e => onMove(t, next.to, e)} aria-label={`${next.label}: ${t.title}`}>{next.to === 'done' ? <Check size={17} strokeWidth={3}/> : <ArrowRight size={17}/>}<span>{next.to === 'review' ? 'Send' : next.label}</span></button>}</div>); };

// One person after another, top to bottom. Inside each: what they're on, what waits for a yes, what's next.
const LANES = ['in_progress', 'review', 'todo'].map(k => COLS.find(c => c.key === k));
const People = ({ tasks, team, leftover, finding }) => {
  const { setPanel } = useWorkspace(), [old, setOld] = useState(false), open = tasks.filter(isOpen), nobody = open.filter(t => !t.assigned_to).sort(order('todo')), add = (id) => setPanel({ create: { assigned_to: id } });
  const n = (l, k) => l.filter(t => t.status === k).length, rows = team.map(p => ({ p, list: open.filter(t => t.assigned_to === p.id).sort(order('todo')) })), busy = rows.filter(r => r.list.length).sort((a, b) => n(b.list, 'in_progress') - n(a.list, 'in_progress') || b.list.length - a.list.length), free = rows.filter(r => !r.list.length);
  return <div className="who-board rows">
    {nobody.length > 0 && <section className="who-col none" aria-label="Needs a person"><header><span><b>Needs a person</b><small>Press Assign and choose who makes it</small></span></header><div className="who-loose"><Few n={6}>{nobody.map(t => <TaskLine key={t.id} t={t} stage={false}/>)}</Few></div></section>}
    {busy.map(({ p, list }) => <section key={p.id} className="who-col" aria-label={p.name}><header><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/><span><b>{p.name}</b></span><button onClick={() => add(p.id)} aria-label={`New task for ${p.name}`}><Plus size={18} strokeWidth={3}/> Task</button></header>
      <div className="who-lanes">{LANES.map(c => { const l = list.filter(t => t.status === c.key); return <div key={c.key} className={`lane lane-${c.key} ${l.length ? '' : 'nil'}`}><h3>{c.label}<b>{l.length}</b></h3>{l.length ? <Few n={3}>{l.map(t => <TaskLine key={t.id} t={t} who={false} stage={false}/>)}</Few> : <p>Nothing</p>}</div>; })}</div></section>)}
    {free.length > 0 && !finding && <section className="who-free" aria-label="Free right now"><h3>Free right now</h3><div>{free.map(({ p }) => <button key={p.id} onClick={() => add(p.id)} aria-label={`New task for ${p.name}`}><Avatar initials={p.avatar_initials || p.name[0]} size="md"/> {p.name.split(' ')[0]} <Plus size={16} strokeWidth={3}/></button>)}</div></section>}
    {leftover.length > 0 && !finding && <section className="who-old" aria-label="Left from earlier months"><button aria-expanded={old} onClick={() => setOld(!old)}><span><b>Left from earlier months</b><small>{leftover.length} {leftover.length === 1 ? 'video' : 'videos'} still unticked on old Trello cards. They don’t count as work now.</small></span><ChevronDown size={20}/></button>{old && <div className="who-loose"><Few n={12}>{leftover.map(t => <TaskLine key={t.id} t={t} stage={false} project/>)}</Few></div>}</section>}</div>;
};

export const TasksPage = () => useFeed() ? <FeedTasks/> : <ClassicTasks/>;
const ClassicTasks = () => {
  const { user } = useAuth(), { setTaskId } = useWorkspace(), admin = user.role === 'admin', narrow = useNarrow();
  const { tasks, leftover, loading, setStatus } = useTasks();
  const team = useGet(admin ? ['/users'] : ['/tasks']), [allDone, setAllDone] = useState(false);
  const [q, setQ] = useState(null), [person, setPerson] = useState(null), [at, setAt] = useState(null), [params, setParams] = useSearchParams(), wanted = params.get('task'), view = admin && params.get('view') !== 'stage' ? 'person' : 'stage';
  useEffect(() => { if (wanted) { setTaskId(wanted); setParams({}, { replace: true }); } }, [wanted, setParams, setTaskId]);
  const people = [...new Map(tasks.filter(t => t.assigned_to && isOpen(t)).map(t => [t.assigned_to, t])).values()].sort((a, b) => a.assignee_name.localeCompare(b.assignee_name)), find = (q || '').toLowerCase();
  const list = tasks.filter(t => (!person || (person === 'none' ? !t.assigned_to : t.assigned_to === person)) && (!find || [t.title, t.client_name, t.project_title, t.assignee_name].some(v => v?.toLowerCase().includes(find))));
  const inStage = (k) => list.filter(t => t.status === k).sort(order(k)), stage = at || ['review', 'in_progress', 'todo'].find(k => (k !== 'review' || admin) && inStage(k).length) || 'todo';
  const move = (t, to, e) => setStatus(t, to, pointOf(e));
  if (loading) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <div className="board-page simple">
      <div className="task-top">
        {q === null && admin && view === 'stage' && people.length > 1 ? <>
          {<div className="by-person" role="group" aria-label="Filter by person"><h3>Filter by person</h3><button aria-pressed={!person} onClick={() => setPerson(null)}>Everyone</button>{people.map(t => <button key={t.assigned_to} aria-pressed={person === t.assigned_to} aria-label={`Only ${t.assignee_name}`} title={t.assignee_name} onClick={() => setPerson(person === t.assigned_to ? null : t.assigned_to)}><Avatar initials={t.assignee_initials} size="sm"/>{t.assignee_name.split(' ')[0]}</button>)}</div>}
          <button className="task-find" onClick={() => setQ('')} aria-label="Find a task"><Search size={20}/></button></>
          : <><div className="search-bar"><Search size={16}/><input autoFocus={q !== null} value={q || ''} onChange={e => setQ(e.target.value)} placeholder="Find a task, client or person" aria-label="Find a task"/></div>{q !== null && <button className="task-find" onClick={() => setQ(null)} aria-label="Stop searching"><X size={20}/></button>}</>}
      </div>
      {view === 'person' ? team ? <People tasks={list} leftover={leftover} finding={!!find} team={team[0].filter(u => u.role !== 'client' && u.is_active !== false && !u.pending)}/> : <div className="center-pad"><Spinner/></div> : narrow ? <>
        <div className="stages big" role="group" aria-label="Stage">{COLS.map(c => <button key={c.key} aria-pressed={stage === c.key} onClick={() => setAt(c.key)}>{c.label}<b>{inStage(c.key).length}</b></button>)}</div>
        {inStage(stage).length ? <Few key={stage + person + find} n={12}>{inStage(stage).map(t => <Row key={t.id} t={t} admin={admin} onOpen={setTaskId} onMove={move}/>)}</Few> : <div className="task-none"><Buddy mood={stage === 'done' ? 'sleep' : 'happy'} size={110}/><p>{find ? 'No task has those words.' : EMPTY[stage]}</p></div>}
      </> : <DragBoard onDrop={(t, s, rect) => setStatus(t, s, rect && { x: rect.left + rect.width / 2, y: rect.top + 30 })}><div className="lists">{COLS.map(c => { const cards = inStage(c.key); return (
        <DropZone key={c.key} id={c.key} className={`list st-${c.key}`} role="region" aria-label={c.label}><div className="list-head"><h3>{c.label}</h3><span>{cards.length}</span></div>
          <div className="list-cards">{cards.slice(0, c.key === 'done' && !allDone ? 5 : 200).map(t => <TaskCard key={t.id} task={t} onOpen={x => setTaskId(x.id)}/>)}{c.key === 'done' && cards.length > 5 && <button className="few-more" onClick={() => setAllDone(!allDone)}>{allDone ? 'Show fewer' : `Show all ${cards.length}`}</button>}{!cards.length && <div className="list-empty">{EMPTY[c.key]}</div>}</div></DropZone>); })}</div></DragBoard>}
    </div>
  );
};
