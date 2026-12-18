import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Edit2, Trash2, CheckSquare, ChevronDown, ChevronRight, X } from '../../lib/icons';
import { api } from '../../utils/api';
import { Modal, Confirm, Badge, PriorityBadge, EmptyState, Spinner, Avatar, fmtDate, toast } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { TaskForm } from '../../components/TaskForm';
import { TaskDetail } from '../../components/TaskDetail';
import { TaskCard } from '../../components/TaskCard';
import { DragBoard, DropZone } from '../../components/DragBoard';
import { COLS, byPriority } from '../../lib/tasks';
import { pointOf, useTasks } from '../../lib/useTasks';

// Grouped by professional — for admin view
const ProfessionalGroupedView = ({ tasks, onOpenTask, users }) => {
  const [collapsed, setCollapsed] = useState({});
  const toggle = id => setCollapsed(prev=>({...prev,[id]:!prev[id]}));

  // Group tasks by assignee
  const groups = {};
  const unassigned = tasks.filter(t=>!t.assigned_to);
  tasks.filter(t=>t.assigned_to).forEach(t => {
    if (!groups[t.assigned_to]) groups[t.assigned_to] = { name:t.assignee_name, initials:t.assignee_initials, tasks:[] };
    groups[t.assigned_to].tasks.push(t);
  });

  const fmtCurrency = (n) => n>0 ? new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:0}).format(n) : '—';

  const renderGroup = (id, name, initials, groupTasks) => {
    const done = groupTasks.filter(t=>t.status==='done').length;
    const totalVal = groupTasks.reduce((s,t)=>s+Number(t.monetary_value||0),0);
    const isOpen = !collapsed[id];
    return (
      <div key={id} className="prof-group">
        <div className="prof-group-header" onClick={()=>toggle(id)}>
          <Avatar initials={initials||name?.[0]||'?'} size="sm"/>
          <div style={{ flex:1 }}>
            <div style={{ fontWeight:700, fontSize:'0.88rem', color:'var(--text)' }}>{name}</div>
            <div style={{ fontSize:'0.8125rem', color:'var(--text3)' }}>{done}/{groupTasks.length} done · {fmtCurrency(totalVal)} potential</div>
          </div>
          <div style={{ display:'flex', gap:'0.4rem', flexWrap:'wrap', marginRight:'0.5rem' }}>
            {COLS.map(col=>{
              const cnt = groupTasks.filter(t=>t.status===col.key).length;
              return cnt>0 ? <span key={col.key} style={{ fontSize:'0.8125rem', background:'var(--surface)', border:'1px solid var(--border)', borderRadius:99, padding:'1px 6px' }}>{col.label}: {cnt}</span> : null;
            })}
          </div>
          {isOpen ? <ChevronDown size={14}/> : <ChevronRight size={14}/>}
        </div>
        {isOpen && (
          <div className="prof-group-body">
            {groupTasks.map(t=>(
              <div key={t.id} style={{ display:'flex', alignItems:'center', gap:'0.75rem', padding:'0.65rem 1rem', borderBottom:'1px solid var(--border)', cursor:'pointer', transition:'background 0.15s' }}
                onClick={()=>onOpenTask(t)}
                onMouseEnter={e=>e.currentTarget.style.background='var(--surface2)'}
                onMouseLeave={e=>e.currentTarget.style.background='transparent'}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontWeight:500, color:'var(--text)', fontSize:'0.84rem', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{t.title}</div>
                  <div style={{ fontSize:'0.8125rem', color:'var(--text3)' }}>{t.project_title||'No project'}{t.client_name?` · ${t.client_name}`:''}</div>
                </div>
                <PriorityBadge priority={t.priority}/>
                <Badge status={t.status}/>
                {t.due_date && <span style={{ fontSize:'0.8125rem', color:'var(--text3)', whiteSpace:'nowrap' }}>{fmtDate(t.due_date)}</span>}
                {t.monetary_value>0 && <span style={{ fontSize:'0.8125rem', color:'var(--ok)', fontWeight:600, whiteSpace:'nowrap' }}>{fmtCurrency(t.monetary_value)}</span>}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div>
      {Object.entries(groups).map(([id,g])=>renderGroup(id, g.name, g.initials, g.tasks))}
      {unassigned.length>0 && renderGroup('unassigned','Unassigned','?',unassigned)}
    </div>
  );
};

// Type a title, press Enter, keep going
const QuickAdd = ({ status, onAdd }) => {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [busy, setBusy] = useState(false);
  const add = async (e) => {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try { await onAdd({ title: title.trim(), status }); setTitle(''); }
    catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  if (!open) return <button className="quick-open" onClick={() => setOpen(true)}><Plus size={16}/> Add a card</button>;
  return (
    <form className="quick" onSubmit={add}>
      <textarea autoFocus rows={2} value={title} onChange={e => setTitle(e.target.value)} placeholder="What needs doing?" aria-label="Card title"
        onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) add(e); if (e.key === 'Escape') setOpen(false); }}/>
      <div><button className="btn btn-primary btn-sm act" disabled={busy || !title.trim()}>{busy ? <Spinner/> : 'Add card'}</button>
      <button type="button" className="btn btn-ghost btn-icon" onClick={() => setOpen(false)} aria-label="Close"><X size={17}/></button></div>
    </form>
  );
};

export const TasksPage = ({ role = 'admin' }) => {
  const { user } = useAuth();
  const { tasks, setTasks, loading, load, setStatus, plan } = useTasks();
  const [projects, setProjects] = useState([]);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [client, setClient] = useState(null);
  const [person, setPerson] = useState(null);
  const [view, setView] = useState('board');
  const [modal, setModal] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [del, setDel] = useState(null);
  const [col, setCol] = useState(0);
  const [params, setParams] = useSearchParams();
  const board = useRef();
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    Promise.all([api.get('/projects'), api.get('/users')]).then(([p, u]) => { setProjects(p); setUsers(u); }).catch(err => toast.error(err.message));
  }, []);
  // Links from search open the card straight away
  const wanted = params.get('task');
  useEffect(() => { if (wanted) { setOpenId(wanted); setParams({}, { replace: true }); } }, [wanted, setParams]);

  const clients = [...new Map(tasks.filter(t => t.client_name).map(t => [t.client_name, t.client_color])).entries()];
  const people = [...new Map(tasks.filter(t => t.assigned_to).map(t => [t.assigned_to, t])).values()];
  const filtered = tasks.filter(t => {
    const q = search.toLowerCase();
    return (!q || [t.title, t.project_title, t.assignee_name, t.client_name].some(v => v?.toLowerCase().includes(q)))
      && (!client || t.client_name === client) && (!person || t.assigned_to === person);
  });
  const detail = tasks.find(t => t.id === openId);

  const handleSave = async (form) => {
    if (modal?.task) { await api.put(`/tasks/${modal.task.id}`, form); toast.success('Task saved'); }
    else { await api.post('/tasks', form); toast.success('Task created'); }
    await load();
  };
  const quickAdd = async (t) => { const made = await api.post('/tasks', t); setTasks(list => [...list, made]); };
  const handleDelete = async () => {
    try { await api.delete(`/tasks/${del.id}`); setTasks(prev => prev.filter(t => t.id !== del.id)); setOpenId(null); toast.success('Task deleted'); }
    catch (err) { toast.error(err.message); }
  };
  const toggle = (t, e) => setStatus(t, t.status === 'done' ? 'todo' : 'done', pointOf(e));
  const showCol = (i) => board.current?.children[i]?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  const onScroll = (e) => { const el = e.currentTarget; setCol(Math.min(COLS.length - 1, Math.round(el.scrollLeft / (el.scrollWidth / COLS.length)))); };

  return (
    <div className="board-page">
      <div className="page-header">
        <div className="page-header-left">
          <h1>{role === 'professional' ? 'My board' : 'Board'}</h1>
        </div>
        <div className="glass-seg" role="group" aria-label="View">
          <button aria-pressed={view === 'board'} onClick={() => setView('board')}>Board</button>
          <button aria-pressed={view === 'list'} onClick={() => setView('list')}>List</button>
          {isAdmin && <button aria-pressed={view === 'grouped'} onClick={() => setView('grouped')}>People</button>}
        </div>
      </div>

      <div className="board-filters">
        <div className="search-bar"><Search size={16}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Filter cards…" aria-label="Filter cards"/></div>
        {clients.length > 1 && clients.map(([name, color]) => (
          <button key={name} className="glass-chip" aria-pressed={client === name} onClick={() => setClient(c => c === name ? null : name)}>
            <i style={{ background: color || 'var(--lime)' }}/>{name}
          </button>
        ))}
        {isAdmin && people.length > 1 && (
          <div className="people">{people.map(t => (
            <button key={t.assigned_to} aria-pressed={person === t.assigned_to} aria-label={`Only ${t.assignee_name}`} title={t.assignee_name} onClick={() => setPerson(p => p === t.assigned_to ? null : t.assigned_to)}><Avatar initials={t.assignee_initials} size="md"/></button>
          ))}</div>
        )}
      </div>

      {loading ? <div className="center-pad"><Spinner size="spinner-lg"/></div>
      : view === 'grouped' ? <ProfessionalGroupedView tasks={filtered} onOpenTask={t => setOpenId(t.id)} users={users}/>
      : view === 'board' ? (
        <>
          <div className="col-tabs" role="group" aria-label="Lists">
            {COLS.map((c, i) => <button key={c.key} aria-pressed={col === i} onClick={() => showCol(i)}>{c.label}<b>{filtered.filter(t => t.status === c.key).length}</b></button>)}
          </div>
          <DragBoard onDrop={(t, status, rect) => setStatus(t, status, rect && { x: rect.left + rect.width / 2, y: rect.top + 30 })}>
            <div className="lists" ref={board} onScroll={onScroll}>
              {COLS.map(c => {
                const cards = filtered.filter(t => t.status === c.key).sort(c.key === 'done' ? (a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')) : byPriority);
                return (
                  <DropZone key={c.key} id={c.key} className="list" role="region" aria-label={c.label}>
                    <div className="list-head"><i className={`kanban-col-dot ${c.dot}`}/><h3>{c.label}</h3><span>{cards.length}</span></div>
                    <div className="list-cards">
                      {cards.map(t => <TaskCard key={t.id} task={t} onOpen={x => setOpenId(x.id)} onToggle={toggle}/>)}
                      {cards.length === 0 && <div className="list-empty">{c.key === 'done' ? 'Finished cards land here.' : 'Drop a card here.'}</div>}
                    </div>
                    {isAdmin && <QuickAdd status={c.key} onAdd={quickAdd}/>}
                  </DropZone>
                );
              })}
            </div>
          </DragBoard>
        </>
      ) : (
        <div className="card" style={{ padding: 0 }}>
          {filtered.length === 0 ? <EmptyState icon={<div className="empty-state-icon"><CheckSquare size={24}/></div>} title="No cards here" description="Clear the filter, or add a new one."/> : (
            <div className="table-wrap"><table>
              <thead><tr><th>Task</th><th>Project</th><th>Assigned</th><th>Priority</th><th>Status</th><th>Due</th><th>Value</th>{isAdmin && <th></th>}</tr></thead>
              <tbody>{filtered.map(t => (
                <tr key={t.id}>
                  <td><button className="link-cell" onClick={() => setOpenId(t.id)}>{t.title}</button></td>
                  <td>{t.project_title || '—'}{t.client_name && <div className="text-xs text-muted">{t.client_name}</div>}</td>
                  <td>{t.assignee_name || <span className="text-muted">Unassigned</span>}</td>
                  <td><PriorityBadge priority={t.priority}/></td>
                  <td><Badge status={t.status}/></td>
                  <td>{fmtDate(t.due_date)}</td>
                  <td>{t.monetary_value > 0 ? t.monetary_value : '—'}</td>
                  {isAdmin && <td><div style={{ display: 'flex', gap: '.35rem' }}>
                    <button className="btn btn-ghost btn-icon" aria-label={`Edit ${t.title}`} onClick={() => setModal({ task: t })}><Edit2 size={14}/></button>
                    <button className="btn btn-danger btn-icon" aria-label={`Delete ${t.title}`} onClick={() => setDel(t)}><Trash2 size={14}/></button>
                  </div></td>}
                </tr>))}</tbody>
            </table></div>
          )}
        </div>
      )}

      {detail && !modal && <TaskDetail task={detail} isAdmin={isAdmin} onClose={() => setOpenId(null)} onStatus={(t, s, e) => setStatus(t, s, pointOf(e))} onPlan={plan} onEdit={t => setModal({ task: t })} onDelete={setDel}/>}
      <Modal open={!!modal} onClose={() => setModal(null)} title="Edit task" size="modal-lg">
        {modal && <TaskForm initial={modal.task} projects={projects} users={users} onSave={handleSave} onClose={() => setModal(null)}/>}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={handleDelete} title="Delete task" message={`Delete "${del?.title}"? This can't be undone.`} danger/>
    </div>
  );
};
