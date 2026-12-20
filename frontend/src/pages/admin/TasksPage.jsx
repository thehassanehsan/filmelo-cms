import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Plus, Search, X } from '../../lib/icons';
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

const readView = () => { try { return localStorage.getItem('fm_tasks_view') || 'person'; } catch { return 'person'; } };
const RANK = { in_progress: 0, review: 1, todo: 2 };

// Who is on what right now, and a button to give each person more
const People = ({ tasks, team }) => {
  const { setPanel } = useWorkspace(), open = tasks.filter(isOpen), nobody = open.filter(t => !t.assigned_to).sort(order('todo')), add = (id) => setPanel({ create: { assigned_to: id } });
  const rows = team.map(p => ({ p, list: open.filter(t => t.assigned_to === p.id).sort((a, b) => RANK[a.status] - RANK[b.status] || order('todo')(a, b)) })), busy = rows.filter(r => r.list.length).sort((a, b) => b.list.filter(t => t.status === 'in_progress').length - a.list.filter(t => t.status === 'in_progress').length || b.list.length - a.list.length), free = rows.filter(r => !r.list.length);
  const say = (l) => { const n = (k) => l.filter(t => t.status === k).length; return [n('in_progress') && `${n('in_progress')} being made`, n('review') && `${n('review')} in review`, n('todo') && `${n('todo')} waiting`].filter(Boolean).join(', '); };
  return <div className="who-board">
    {nobody.length > 0 && <section className="who-col none" aria-label="Needs a person"><header><span><b>Needs a person</b><small>{nobody.length} {nobody.length === 1 ? 'task' : 'tasks'} to give out</small></span></header><Few n={4}>{nobody.map(t => <TaskLine key={t.id} t={t} stage={false}/>)}</Few></section>}
    {busy.map(({ p, list }) => <section key={p.id} className="who-col" aria-label={p.name}><header><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/><span><b>{p.name}</b><small>{say(list)}</small></span><button onClick={() => add(p.id)} aria-label={`New task for ${p.name}`}><Plus size={18} strokeWidth={3}/> Task</button></header><Few n={4}>{list.map(t => <TaskLine key={t.id} t={t} who={false}/>)}</Few></section>)}
    {free.length > 0 && <section className="who-free" aria-label="Free right now"><h3>Free right now</h3><div>{free.map(({ p }) => <button key={p.id} onClick={() => add(p.id)} aria-label={`New task for ${p.name}`}><Avatar initials={p.avatar_initials || p.name[0]} size="md"/> {p.name.split(' ')[0]} <Plus size={16} strokeWidth={3}/></button>)}</div></section>}</div>;
};

export const TasksPage = () => useFeed() ? <FeedTasks/> : <ClassicTasks/>;
const ClassicTasks = () => {
  const { user } = useAuth(), { setTaskId } = useWorkspace(), admin = user.role === 'admin', narrow = useNarrow();
  const { tasks, loading, setStatus } = useTasks();
  const team = useGet(admin ? ['/users'] : ['/tasks']), [view, setView] = useState(admin ? readView : 'stage'), [allDone, setAllDone] = useState(false), see = (v) => { setView(v); try { localStorage.setItem('fm_tasks_view', v); } catch { /* private mode */ } };
  const [q, setQ] = useState(null), [person, setPerson] = useState(null), [at, setAt] = useState(null), [params, setParams] = useSearchParams(), wanted = params.get('task');
  useEffect(() => { if (wanted) { setTaskId(wanted); setParams({}, { replace: true }); } }, [wanted, setParams, setTaskId]);
  const people = [...new Map(tasks.filter(t => t.assigned_to && isOpen(t)).map(t => [t.assigned_to, t])).values()].sort((a, b) => a.assignee_name.localeCompare(b.assignee_name)), find = (q || '').toLowerCase();
  const list = tasks.filter(t => (!person || (person === 'none' ? !t.assigned_to : t.assigned_to === person)) && (!find || [t.title, t.client_name, t.project_title, t.assignee_name].some(v => v?.toLowerCase().includes(find))));
  const inStage = (k) => list.filter(t => t.status === k).sort(order(k)), stage = at || ['review', 'in_progress', 'todo'].find(k => (k !== 'review' || admin) && inStage(k).length) || 'todo';
  const move = (t, to, e) => setStatus(t, to, pointOf(e));
  if (loading) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <div className="board-page simple">
      <div className="task-top">
        {q === null ? <>
          {admin && <div className="two" role="group" aria-label="Show tasks"><button aria-pressed={view === 'person'} onClick={() => see('person')}>By person</button><button aria-pressed={view === 'stage'} onClick={() => see('stage')}>By stage</button></div>}
          {admin && view === 'stage' && people.length > 1 && <div className="task-people" role="group" aria-label="Whose tasks"><button className="all" aria-pressed={!person} onClick={() => setPerson(null)}>All</button>{people.map(t => <button key={t.assigned_to} aria-pressed={person === t.assigned_to} aria-label={`Only ${t.assignee_name}`} title={t.assignee_name} onClick={() => setPerson(person === t.assigned_to ? null : t.assigned_to)}><Avatar initials={t.assignee_initials} size="md"/></button>)}</div>}
          <button className="task-find" onClick={() => setQ('')} aria-label="Find a task"><Search size={20}/></button></>
          : <><div className="search-bar"><Search size={16}/><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Find a task, client or person" aria-label="Find a task"/></div><button className="task-find" onClick={() => setQ(null)} aria-label="Stop searching"><X size={20}/></button></>}
      </div>
      {view === 'person' ? team ? <People tasks={list} team={team[0].filter(u => u.role !== 'client' && u.is_active !== false && !u.pending)}/> : <div className="center-pad"><Spinner/></div> : narrow ? <>
        <div className="stages big" role="group" aria-label="Stage">{COLS.map(c => <button key={c.key} aria-pressed={stage === c.key} onClick={() => setAt(c.key)}>{c.label}<b>{inStage(c.key).length}</b></button>)}</div>
        {inStage(stage).length ? <Few key={stage + person + find} n={12}>{inStage(stage).map(t => <Row key={t.id} t={t} admin={admin} onOpen={setTaskId} onMove={move}/>)}</Few> : <div className="task-none"><Buddy mood={stage === 'done' ? 'sleep' : 'happy'} size={110}/><p>{find ? 'No task has those words.' : EMPTY[stage]}</p></div>}
      </> : <DragBoard onDrop={(t, s, rect) => setStatus(t, s, rect && { x: rect.left + rect.width / 2, y: rect.top + 30 })}><div className="lists">{COLS.map(c => { const cards = inStage(c.key); return (
        <DropZone key={c.key} id={c.key} className={`list st-${c.key}`} role="region" aria-label={c.label}><div className="list-head"><h3>{c.label}</h3><span>{cards.length}</span></div>
          <div className="list-cards">{cards.slice(0, c.key === 'done' && !allDone ? 5 : 200).map(t => <TaskCard key={t.id} task={t} onOpen={x => setTaskId(x.id)}/>)}{c.key === 'done' && cards.length > 5 && <button className="few-more" onClick={() => setAllDone(!allDone)}>{allDone ? 'Show fewer' : `Show all ${cards.length}`}</button>}{!cards.length && <div className="list-empty">{EMPTY[c.key]}</div>}</div></DropZone>); })}</div></DragBoard>}
    </div>
  );
};
