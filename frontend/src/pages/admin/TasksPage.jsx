import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Plus, Search, X } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useFeed } from '../../lib/look';
import { FeedTasks } from '../feed/FeedTasks';
import { useGet } from '../../lib/useGet';
import { onColor } from '../../lib/color';
import { COLS, byPriority, dueDay, stageOf, today } from '../../lib/tasks';
import { pointOf, useTasks } from '../../lib/useTasks';
import { Buddy } from '../../components/Buddy';
import { DragBoard, DropZone } from '../../components/DragBoard';
import { BrandFace } from '../../components/BrandFace';
import { Few, Stage } from '../../components/Fold';
import { useNarrow } from '../../components/MindMap';
import { TaskCard } from '../../components/TaskCard';
import { TaskLine, dueWords, isLate, isOpen } from '../../components/TaskLine';
import { nextStep } from '../../components/TaskSheet';
import { WhoButton } from '../../components/Give';
import { Avatar, Spinner } from '../../components/ui';

const ENDED = ['done', 'posted'];
const order = (k) => ENDED.includes(k) ? (a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')) : (a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9') || byPriority(a, b);
const EMPTY = { todo: 'Nothing waiting.', shot: 'Filmed videos wait here for their footage.', uploaded: 'Ready to edit, once footage is in.', in_progress: 'Nobody is on anything right now.', review: 'Nothing to look at.', done: 'Finished work lands here.', posted: 'Videos that are out land here.' };

// On a phone: one stage at a time, and one button that moves a task along
const Row = ({ t, admin, onOpen, onMove, stage, brand = true }) => { const next = nextStep(t, admin); return (
  <div className={`task-line ${isOpen(t) ? '' : 'is-done'}`}>{!stage && <WhoButton t={t}/>}<button className="task-line-main" onClick={() => onOpen(t.id)}><span><b>{t.title}</b><small className={isLate(t) ? 'late' : ''}>{[t.kind === 'static' && 'Static post', brand && t.client_name, isOpen(t) && dueWords(t)].filter(Boolean).join(' · ') || t.project_title || t.assignee_name}</small></span></button>{stage && <Stage status={stageOf(t)}/>}
    {next && <button className="task-line-next" data-quiet onClick={e => onMove(t, next.to, e)} aria-label={`${next.label}: ${t.title}`}>{ENDED.includes(next.to) ? <Check size={17} strokeWidth={3}/> : <ArrowRight size={17}/>}<span>{next.to === 'review' ? 'Send' : next.label}</span></button>}</div>); };

// One person after another, top to bottom. Inside each: what they're on, what waits for a yes, what's next.
const LANES = ['in_progress', 'review', 'todo'].map(k => COLS.find(c => c.key === k));
const People = ({ tasks, team, finding }) => {
  const { setPanel } = useWorkspace(), open = tasks.filter(isOpen), add = (id) => setPanel({ create: { assigned_to: id } });
  const n = (l, k) => l.filter(t => t.status === k).length, rows = team.map(p => ({ p, list: open.filter(t => t.assigned_to === p.id).sort(order('todo')) })), busy = rows.filter(r => r.list.length).sort((a, b) => n(b.list, 'in_progress') - n(a.list, 'in_progress') || b.list.length - a.list.length), free = rows.filter(r => !r.list.length);
  return <div className="who-board rows">
    {busy.map(({ p, list }) => <section key={p.id} className="who-col" aria-label={p.name}><header><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/><span><b>{p.name}</b></span><button onClick={() => add(p.id)} aria-label={`New task for ${p.name}`}><Plus size={18} strokeWidth={3}/> Task</button></header>
      <div className="who-lanes">{LANES.map(c => { const l = list.filter(t => t.status === c.key); return <div key={c.key} className={`lane lane-${c.key} ${l.length ? '' : 'nil'}`}><h3>{c.label}<b>{l.length}</b></h3>{l.length ? <Few n={3}>{l.map(t => <TaskLine key={t.id} t={t} who={false} stage={!!t.footage}/>)}</Few> : <p>Nothing</p>}</div>; })}</div></section>)}
    {!busy.length && finding && <p className="quiet">No task has those words.</p>}
    {free.length > 0 && !finding && <section className="who-free" aria-label="Free right now"><h3>Free right now</h3><div>{free.map(({ p }) => <button key={p.id} onClick={() => add(p.id)} aria-label={`New task for ${p.name}`}><Avatar initials={p.avatar_initials || p.name[0]} size="md"/> {p.name.split(' ')[0]} <Plus size={16} strokeWidth={3}/></button>)}</div></section>}</div>;
};

// The same work as columns to drag between, or one stage at a time on a phone
const Stages = ({ list, admin, setStatus, finding }) => {
  const { setTaskId } = useWorkspace(), narrow = useNarrow(), [at, setAt] = useState(null), [all, setAll] = useState(null);
  const inStage = (k) => list.filter(t => stageOf(t) === k).sort(order(k)), stage = at || ['review', 'in_progress', 'todo'].find(k => (k !== 'review' || admin) && inStage(k).length) || 'todo', move = (t, to, e) => setStatus(t, to, pointOf(e));
  if (narrow) return <><div className="stages big" role="group" aria-label="Stage">{COLS.map(c => <button key={c.key} aria-pressed={stage === c.key} onClick={() => setAt(c.key)}>{c.label}<b>{inStage(c.key).length}</b></button>)}</div>
    {inStage(stage).length ? <Few key={stage + finding} n={12}>{inStage(stage).map(t => <Row key={t.id} t={t} admin={admin} onOpen={setTaskId} onMove={move}/>)}</Few> : <div className="task-none"><Buddy mood={ENDED.includes(stage) ? 'sleep' : 'happy'} size={110}/><p>{finding ? 'No task has those words.' : EMPTY[stage]}</p></div>}</>;
  return <DragBoard onDrop={(t, s, rect) => setStatus(t, s, rect && { x: rect.left + rect.width / 2, y: rect.top + 30 })}><div className="lists seven">{COLS.map(c => { const cards = inStage(c.key), long = ENDED.includes(c.key), more = all === c.key; return (
    <DropZone key={c.key} id={c.key} className={`list st-${c.key}`} role="region" aria-label={c.label}><div className="list-head"><h3>{c.label}</h3><span>{cards.length}</span></div>
      <div className="list-cards">{cards.slice(0, long && !more ? 5 : 200).map(t => <TaskCard key={t.id} task={t} onOpen={x => setTaskId(x.id)}/>)}{long && cards.length > 5 && <button className="few-more" onClick={() => setAll(more ? null : c.key)}>{more ? 'Show fewer' : `Show all ${cards.length}`}</button>}{!cards.length && <div className="list-empty">{EMPTY[c.key]}</div>}</div></DropZone>); })}</div></DragBoard>;
};

// What someone on the team has taken or been given: brand by brand, or as one list
const Mine = ({ list, view, setStatus, finding }) => {
  const { setTaskId } = useWorkspace(), brands = useGet(['/brands'])?.[0] || [], open = list.filter(isOpen).sort(order('todo')), move = (t, to, e) => setStatus(t, to, pointOf(e)), row = (t) => <Row key={t.id} t={t} stage onOpen={setTaskId} onMove={move} brand={view === 'list'}/>;
  if (!open.length) return <div className="task-none"><Buddy mood="happy" size={120}/><p>{finding ? 'No task has those words.' : 'Nothing on your list. Pick a video from the board.'}</p>{!finding && <Link className="btn btn-primary btn-lg" to="/professional/trello">Open the board <ArrowRight size={18}/></Link>}</div>;
  const soon = (t) => dueDay(t) && dueDay(t) <= today(), parts = view === 'list' ? [['Late or due today', open.filter(t => t.status !== 'review' && soon(t))], ['To make', open.filter(t => t.status !== 'review' && !soon(t))], ['Waiting for a yes', open.filter(t => t.status === 'review')]].filter(p => p[1].length).map(([name, l]) => ({ name, l }))
    : [...new Set(open.map(t => t.client_id || ''))].map(id => { const l = open.filter(t => (t.client_id || '') === id); return { name: l[0].client_name || 'Everything else', l, b: brands.find(b => b.client_id === id) || (id && { name: l[0].client_name, color: l[0].client_color }) }; });
  return <div className="mine">{parts.map(({ name, l, b }) => <section key={name} aria-label={name} className={b ? 'of-brand' : ''} style={b ? { '--b': b.color || '#3A4254', '--on-b': onColor(b.color || '#3A4254') } : undefined}><header>{b && <BrandFace brand={b} size={44}/>}<h2>{name}</h2><b>{l.length}</b></header><Few n={12}>{l.map(row)}</Few></section>)}</div>;
};

export const TasksPage = () => { const { user } = useAuth(), feed = useFeed(); return feed && user.role === 'admin' ? <FeedTasks/> : <Tasks/>; };
const Tasks = () => {
  const { user } = useAuth(), { setTaskId } = useWorkspace(), admin = user.role === 'admin', { tasks: every, loading, setStatus } = useTasks(), team = useGet(admin ? ['/users'] : ['/tasks']);
  const [q, setQ] = useState(null), [person, setPerson] = useState(null), [params, setParams] = useSearchParams(), wanted = params.get('task'), asked = params.get('view'), view = admin ? asked === 'stage' ? 'stage' : 'person' : ['stage', 'list'].includes(asked) ? asked : 'brand';
  useEffect(() => { if (wanted) { setTaskId(wanted); setParams({}, { replace: true }); } }, [wanted, setParams, setTaskId]);
  const tasks = every.filter(t => t.assigned_to); // work without a person waits on the board, not here
  const people = [...new Map(tasks.filter(isOpen).map(t => [t.assigned_to, t])).values()].sort((a, b) => a.assignee_name.localeCompare(b.assignee_name)), find = (q || '').trim().toLowerCase();
  const list = tasks.filter(t => (!person || t.assigned_to === person) && (!find || [t.title, t.client_name, t.project_title, t.assignee_name].some(v => v?.toLowerCase().includes(find))));
  if (loading) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <div className="board-page simple">
      <div className="task-top">
        {q === null && admin && view === 'stage' && people.length > 1 ? <>
          <div className="by-person" role="group" aria-label="Filter by person"><h3>Filter by person</h3><button aria-pressed={!person} onClick={() => setPerson(null)}>Everyone</button>{people.map(t => <button key={t.assigned_to} aria-pressed={person === t.assigned_to} aria-label={`Only ${t.assignee_name}`} title={t.assignee_name} onClick={() => setPerson(person === t.assigned_to ? null : t.assigned_to)}><Avatar initials={t.assignee_initials} size="sm"/>{t.assignee_name.split(' ')[0]}</button>)}</div>
          <button className="task-find" onClick={() => setQ('')} aria-label="Find a task"><Search size={20}/></button></>
          : <><div className="search-bar"><Search size={16}/><input autoFocus={q !== null} value={q || ''} onChange={e => setQ(e.target.value)} placeholder={admin ? 'Find a task, client or person' : 'Find a task or brand'} aria-label="Find a task"/></div>{q !== null && <button className="task-find" onClick={() => setQ(null)} aria-label="Stop searching"><X size={20}/></button>}</>}
      </div>
      {view === 'person' ? team ? <People tasks={list} finding={!!find} team={team[0].filter(u => u.role !== 'client' && u.is_active !== false && !u.pending)}/> : <div className="center-pad"><Spinner/></div>
        : view === 'stage' ? <Stages list={list} admin={admin} setStatus={setStatus} finding={find}/> : <Mine list={list} view={view} setStatus={setStatus} finding={!!find}/>}
    </div>
  );
};
