import { useEffect, useState } from 'react';
import { CalendarDays, MessageSquare, Pencil, Timer, Trash2 } from '../lib/icons';
import { api } from '../utils/api';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar, Modal, Spinner, fmtCurrency, timeAgo, toast } from './ui';
import { DueChip } from './TaskCard';
import { COLS, addDays, plannedDay, prettyDay, today } from '../lib/tasks';

export const TaskDetail = ({ task, isAdmin, onClose, onStatus, onPlan, onEdit, onDelete }) => {
  const { startFocus } = useWorkspace();
  const [comments, setComments] = useState(null);
  const [text, setText] = useState('');
  const [posting, setPosting] = useState(false);
  const planned = plannedDay(task);

  useEffect(() => {
    let on = true;
    api.get(`/tasks/${task.id}`).then(t => on && setComments(t.comments || [])).catch(() => on && setComments([]));
    return () => { on = false; };
  }, [task.id]);

  const post = async (e) => {
    e.preventDefault();
    if (!text.trim()) return;
    setPosting(true);
    try { const c = await api.post(`/tasks/${task.id}/comments`, { content: text.trim() }); setComments(p => [...(p || []), c]); setText(''); }
    catch (err) { toast.error(err.message); } finally { setPosting(false); }
  };

  return (
    <Modal open onClose={onClose} title={task.title} size="modal-xl">
      <div className="detail">
        <div className="detail-main">
          <div className="detail-chips">
            {task.client_name && <span className="tlabel" style={{ '--c': task.client_color || 'var(--teal)' }}>{task.client_name}</span>}
            <DueChip task={task}/>
            {task.project_title && <span className="tcard-project">{task.project_title}</span>}
          </div>
          <p className="detail-text">{task.description || 'No description yet.'}</p>
          {task.notes && <div className="detail-note"><strong>Internal notes</strong>{task.notes}</div>}
          {task.tags?.length > 0 && <div className="detail-chips">{task.tags.map(t => <span key={t} className="revision-badge">{t}</span>)}</div>}

          <h4 className="detail-h"><MessageSquare size={16}/> Comments</h4>
          <form className="detail-post" onSubmit={post}>
            <input className="form-input" value={text} onChange={e => setText(e.target.value)} placeholder="Write a comment…" aria-label="Write a comment"/>
            <button className="btn btn-accent" disabled={posting || !text.trim()}>{posting ? <Spinner/> : 'Post'}</button>
          </form>
          {comments === null ? <Spinner/> : comments.slice().reverse().map(c => (
            <div key={c.id} className="remark">
              <div className="remark-header"><Avatar initials={c.avatar_initials || c.user_name?.[0] || '?'} size="sm"/><strong>{c.user_name}</strong><span style={{ marginLeft: 'auto' }}>{timeAgo(c.created_at)}</span></div>
              {c.content}
            </div>
          ))}
        </div>

        <aside className="detail-side">
          {task.status !== 'done' && <button className="btn btn-primary" onClick={() => { onClose(); startFocus(task); }}><Timer size={17}/> Start focus</button>}
          <div className="side-group"><span>Status</span>
            <div className="seg" role="group" aria-label="Status">
              {COLS.map(c => <button key={c.key} aria-pressed={task.status === c.key} onClick={(e) => task.status !== c.key && onStatus(task, c.key, e)}><i className={`kanban-col-dot ${c.dot}`}/>{c.label}</button>)}
            </div>
          </div>
          <div className="side-group"><span>Plan to work on it</span>
            <div className="plan-chips">
              <button aria-pressed={planned === today()} onClick={() => onPlan(task, today())}>Today</button>
              <button aria-pressed={planned === addDays(today(), 1)} onClick={() => onPlan(task, addDays(today(), 1))}>Tomorrow</button>
              <label><CalendarDays size={15}/><input type="date" value={planned || ''} onChange={e => onPlan(task, e.target.value || null)} aria-label="Pick a day"/></label>
            </div>
            <small>{planned ? `Planned for ${prettyDay(planned)}. ` : ''}Planning never changes the due date.</small>
          </div>
          {task.assignee_name && <div className="side-group"><span>Assigned to</span><div className="side-person"><Avatar initials={task.assignee_initials} size="sm"/>{task.assignee_name}</div></div>}
          {Number(task.monetary_value) > 0 && <div className="side-group"><span>Value</span><strong>{fmtCurrency(task.monetary_value)}</strong></div>}
          {isAdmin && <div className="side-row">
            <button className="btn btn-secondary btn-sm" onClick={() => onEdit(task)}><Pencil size={14}/> Edit</button>
            <button className="btn btn-danger btn-sm" onClick={() => onDelete(task)}><Trash2 size={14}/> Delete</button>
          </div>}
        </aside>
      </div>
    </Modal>
  );
};
