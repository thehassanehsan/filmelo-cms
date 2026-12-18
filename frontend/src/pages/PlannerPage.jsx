import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Inbox } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Confirm, Modal, Spinner, plural, toast } from '../components/ui';
import { TaskCard } from '../components/TaskCard';
import { TaskDetail } from '../components/TaskDetail';
import { TaskForm } from '../components/TaskForm';
import { DragBoard, DropZone } from '../components/DragBoard';
import { addDays, byPriority, prettyDay, toDate, today, workDay } from '../lib/tasks';
import { pointOf, useTasks } from '../lib/useTasks';
import { api } from '../utils/api';

const monday = (key) => addDays(key, -((toDate(key).getDay() + 6) % 7));

export const PlannerPage = () => {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const { tasks, setTasks, loading, load, setStatus, plan } = useTasks();
  const now = today();
  const [start, setStart] = useState(monday(now));
  const [picked, setPicked] = useState(now); // the day shown on a phone
  const [team, setTeam] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [edit, setEdit] = useState(null);
  const [del, setDel] = useState(null);
  const week = useRef();

  const mine = tasks.filter(t => t.assigned_to === user.id);
  const showTeam = isAdmin && (team ?? (!loading && mine.length === 0));
  const list = isAdmin && !showTeam ? mine : tasks;
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const on = (d) => list.filter(t => workDay(t) === d).sort((a, b) => (a.status === 'done') - (b.status === 'done') || byPriority(a, b));
  const tray = list.filter(t => t.status !== 'done' && (!workDay(t) || workDay(t) < now)).sort(byPriority);
  const detail = tasks.find(t => t.id === openId);
  const toggle = (t, e) => setStatus(t, t.status === 'done' ? 'todo' : 'done', pointOf(e));
  const move = (n) => { setStart(s => addDays(s, n * 7)); setPicked(p => addDays(p, n * 7)); };

  // Open on today, sideways only
  useEffect(() => { const w = week.current, d = w?.querySelector('.is-today'); if (d) w.scrollLeft = d.offsetLeft - w.offsetLeft; }, [loading, start]);

  const drop = async (t, zone) => {
    const day = String(zone).replace(/^(day|pill):/, '');
    if (zone === 'tray') { await plan(t, null); return; }
    if (workDay(t) === day) return;
    await plan(t, day);
    toast.success(`Planned for ${day === now ? 'today' : prettyDay(day)}`);
  };
  const card = (t) => <TaskCard key={t.id} task={t} onOpen={x => setOpenId(x.id)} onToggle={toggle}/>;

  return (
    <div className="planner-page">
      <div className="page-header">
        <div className="page-header-left">
          <h1>{start === monday(now) ? 'This week' : `${prettyDay(start, { day: 'numeric', month: 'short' })} to ${prettyDay(days[6], { day: 'numeric', month: 'short' })}`}</h1>
        </div>
        <div className="planner-tools">
          {isAdmin && <div className="glass-seg" role="group" aria-label="Whose tasks"><button aria-pressed={!showTeam} onClick={() => setTeam(false)}>Mine</button><button aria-pressed={showTeam} onClick={() => setTeam(true)}>Team</button></div>}
          <div className="glass-seg"><button onClick={() => move(-1)} aria-label="Previous week"><ChevronLeft size={18}/></button><button onClick={() => { setStart(monday(now)); setPicked(now); }}>Today</button><button onClick={() => move(1)} aria-label="Next week"><ChevronRight size={18}/></button></div>
        </div>
      </div>
      {loading ? <div className="center-pad"><Spinner size="spinner-lg"/></div> : (
        <DragBoard onDrop={drop}>
          <div className="day-strip">
            {days.map(d => (
              <DropZone key={d} id={`pill:${d}`} className="day-pill-zone">
                <button className={`day-pill ${d === now ? 'is-today' : ''}`} aria-pressed={d === picked} onClick={() => setPicked(d)}>
                  <small>{prettyDay(d, { weekday: 'short' })}</small><b>{toDate(d).getDate()}</b><i className={on(d).some(t => t.status !== 'done') ? 'has' : ''}/>
                </button>
              </DropZone>
            ))}
          </div>
          <div className="planner">
            <DropZone id="tray" className="tray" role="region" aria-label="To plan">
              <div className="list-head"><Inbox size={17}/><h3>To plan</h3><span>{tray.length}</span></div>
              <p className="tray-hint">No day yet, or left over. Drag one onto a day.</p>
              <div className="list-cards">{tray.length ? tray.map(card) : <div className="list-empty">Everything has a day.</div>}</div>
            </DropZone>
            <div className="week" ref={week}>
              {days.map(d => {
                const items = on(d), open = items.filter(t => t.status !== 'done').length;
                return (
                  <DropZone key={d} id={`day:${d}`} className={`day ${d === now ? 'is-today' : ''} ${d === picked ? 'picked' : ''} ${d < now ? 'past' : ''}`} role="region" aria-label={prettyDay(d)}>
                    <div className="day-head"><b>{toDate(d).getDate()}</b><div><h3>{prettyDay(d, { weekday: 'long' })}</h3><small>{open ? `${plural(open, 'task')} open` : items.length ? 'All done' : 'Free'}</small></div></div>
                    <div className="list-cards">{items.map(card)}{items.length === 0 && <div className="list-empty">Room to breathe.</div>}</div>
                  </DropZone>
                );
              })}
            </div>
          </div>
        </DragBoard>
      )}
      {detail && !edit && <TaskDetail task={detail} isAdmin={isAdmin} onClose={() => setOpenId(null)} onStatus={(t, s, e) => setStatus(t, s, pointOf(e))} onPlan={plan} onDelete={setDel}
        onEdit={async t => { const [projects, users] = await Promise.all([api.get('/projects'), api.get('/users')]); setEdit({ t, projects, users }); }}/>}
      <Modal open={!!edit} onClose={() => setEdit(null)} title="Edit task" size="modal-lg">
        {edit && <TaskForm initial={edit.t} projects={edit.projects} users={edit.users} onClose={() => setEdit(null)} onSave={async f => { await api.put(`/tasks/${edit.t.id}`, f); await load(); }}/>}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} title="Delete task" message={`Delete "${del?.title}"? This can't be undone.`} danger
        onConfirm={async () => { try { await api.delete(`/tasks/${del.id}`); setTasks(l => l.filter(t => t.id !== del.id)); setOpenId(null); } catch (e) { toast.error(e.message); } }}/>
    </div>
  );
};
