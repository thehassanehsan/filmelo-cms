import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Flame, Hourglass, Timer, Trash2 } from '../lib/icons';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { celebrate } from '../lib/celebrate';
import { play } from '../lib/sound';
import { COLS, dueDay, dueLabel, prettyDay, tasksChanged } from '../lib/tasks';
import { ForWhom, When, Who } from './TaskPicks';
import { isLate } from './TaskLine';
import { Avatar, Confirm, Modal, PrivateTag, Spinner, fmtCurrency, timeAgo, toast } from './ui';

// The one obvious next step from where a task is now
export const nextStep = (t, admin) => ({ todo: { to: 'in_progress', label: 'Start' }, in_progress: { to: 'review', label: 'Send for review' }, review: admin ? { to: 'done', label: 'Approve' } : null })[t.status] || null;

// Where it is, as four big steps
export const StageBar = ({ status, onPick }) => {
  const at = COLS.findIndex(c => c.key === status);
  return <div className="stagebar" role="group" aria-label="Stage">{COLS.map((c, i) => <button type="button" key={c.key} className={`${i < at ? 'past' : ''} st-${c.key}`} aria-pressed={i === at} onClick={(e) => i !== at && onPick(c.key, e)}><i>{i < at || (i === at && c.key === 'done') ? <Check size={16} strokeWidth={3}/> : i + 1}</i>{c.label}</button>)}</div>;
};

// One row that opens its choices in place
const Row = ({ label, value, open, onOpen, late, children }) => <div className={`task-row ${open ? 'on' : ''}`}>
  {onOpen ? <button type="button" aria-expanded={open} onClick={onOpen}><span>{label}</span><b className={late ? 'late' : ''}>{value}</b><ChevronDown size={18}/></button> : <div><span>{label}</span><b className={late ? 'late' : ''}>{value}</b></div>}
  {open && children}</div>;

export const TaskSheet = ({ id, onClose }) => {
  const { user } = useAuth(), { startFocus } = useWorkspace(), admin = user.role === 'admin';
  const [t, setT] = useState(() => (api.peek('/tasks') || []).find(x => x.id === id) || null), [notes, setNotes] = useState(null), [open, setOpen] = useState(null), [text, setText] = useState(''), [busy, setBusy] = useState(false), [del, setDel] = useState(false);
  const lists = useGet(admin ? ['/projects', '/users', '/brands'] : ['/brands']), close = useRef(onClose); close.current = onClose;
  useEffect(() => { let on = true; api.get(`/tasks/${id}`).then(x => { if (on) { setT(x); setNotes(x.comments || []); } }).catch(e => { if (on) { toast.error(e.status === 404 ? 'That task is no longer here' : e.message); close.current(); } }); return () => { on = false; }; }, [id]);

  const save = useCallback(async (patch, after) => {
    const before = t; setT(o => ({ ...o, ...patch }));
    try { const r = await api.put(`/tasks/${id}`, patch); setT(o => ({ ...o, ...r })); tasksChanged(); after?.(r); }
    catch (e) { setT(before); toast.error(e.message); }
  }, [id, t]);
  const stage = (status, e) => {
    const r = e?.currentTarget?.getBoundingClientRect();
    if (status === 'done') celebrate(r && r.left + r.width / 2, r && r.top); else play('stage', COLS.findIndex(c => c.key === status));
    save({ status });
  };
  if (!t) return <Modal open onClose={onClose} title="Task"><div className="center-pad"><Spinner/></div></Modal>;

  const [projects, users, brands] = admin ? lists || [] : [], people = (users || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), next = nextStep(t, admin), due = dueDay(t), flip = (k) => () => setOpen(open === k ? null : k);
  const say = async (e) => { e.preventDefault(); if (!text.trim()) return; setBusy(true); try { const c = await api.post(`/tasks/${id}/comments`, { content: text.trim() }); setNotes(l => [...(l || []), c]); setText(''); } catch (err) { toast.error(err.message); } finally { setBusy(false); } };
  const remove = async () => { try { await api.delete(`/tasks/${id}`); tasksChanged(); toast.success('Task deleted'); onClose(); } catch (e) { toast.error(e.message); } };
  return (
    <Modal open onClose={onClose} title={t.title} size="modal-task">
      <div className="task-sheet">
        <StageBar status={t.status} onPick={stage}/>
        {next && <div className="task-next"><button className="btn btn-primary btn-lg" onClick={e => stage(next.to, e)}>{next.label} <ArrowRight size={18}/></button>{t.status === 'review' && <button className="btn btn-secondary btn-lg" onClick={e => stage('in_progress', e)}>Needs changes</button>}</div>}
        {!next && t.status === 'review' && <p className="task-wait"><Hourglass size={20}/> Waiting for someone to approve it.</p>}
        <div className="task-rows">
          <Row label="Who" value={t.assignee_name || 'Nobody yet'} open={open === 'who'} onOpen={admin ? flip('who') : null}><Who people={people} value={t.assigned_to} onChange={v => { const p = people.find(x => x.id === v); save({ assigned_to: v, assignee_name: p?.name || null }, () => p && toast.success(`${p.name.split(' ')[0]} has it now`)); setOpen(null); }}/></Row>
          <Row label="When" late={isLate(t)} value={due ? `${dueLabel(due) === 'Today' || dueLabel(due) === 'Tomorrow' ? dueLabel(due) : prettyDay(due)}${isLate(t) ? ', late' : ''}` : 'No date'} open={open === 'when'} onOpen={admin ? flip('when') : null}><When value={due} onChange={v => { save({ due_date: v }); setOpen(null); }}/></Row>
          <Row label="For" value={<>{[t.client_name, t.project_title].filter(Boolean).join(', ') || 'Nothing special'} <PrivateTag on={t.is_private}/></>} open={open === 'for'} onOpen={admin && projects ? flip('for') : null}>{projects && <ForWhom projects={projects} brands={brands} value={t.project_id} onChange={v => save({ project_id: v })}/>}</Row>
          {!admin && Number(t.monetary_value) > 0 && <Row label="Pay" value={fmtCurrency(t.monetary_value)}/>}
        </div>
        {t.description && open !== 'more' && <p className="task-text selectable">{t.description}</p>}
        {t.notes && open !== 'more' && <p className="task-text selectable">{t.notes}</p>}
        <section className="task-talk"><form onSubmit={say}><input className="form-input" value={text} onChange={e => setText(e.target.value)} placeholder="Write a comment" aria-label="Write a comment" enterKeyHint="send"/>{text.trim() && <button className="btn btn-primary" disabled={busy}>Send</button>}</form>
          {notes?.slice().reverse().map(c => <div key={c.id} className="task-said"><Avatar initials={c.avatar_initials || c.user_name?.[0] || '?'} size="sm"/><div><b>{c.user_name}</b> <small>{timeAgo(c.created_at)}</small><p>{c.content}</p></div></div>)}</section>
        <button type="button" className="task-more" aria-expanded={open === 'more'} onClick={flip('more')}>More <ChevronDown size={17}/></button>
        {open === 'more' && <section className="task-extra">
          <div className="picks">{admin && <button type="button" className="pick" aria-pressed={t.priority === 'urgent'} onClick={() => save({ priority: t.priority === 'urgent' ? 'medium' : 'urgent' })}><Flame size={18}/> Urgent</button>}
            {t.status !== 'done' && <button type="button" className="pick" onClick={() => { onClose(); startFocus(t); }}><Timer size={18}/> Focus timer</button>}</div>
          {admin && <><label>Name<input className="form-input" defaultValue={t.title} maxLength={255} onBlur={e => e.target.value.trim() && e.target.value.trim() !== t.title && save({ title: e.target.value.trim() })}/></label>
            <label>Details<textarea className="form-textarea" rows={3} defaultValue={t.description || ''} onBlur={e => e.target.value !== (t.description || '') && save({ description: e.target.value })}/></label>
            <label>Note for the team<textarea className="form-textarea" rows={2} defaultValue={t.notes || ''} onBlur={e => e.target.value !== (t.notes || '') && save({ notes: e.target.value })}/></label>
            <label>Pay for this task<input className="form-input" type="number" min="0" inputMode="decimal" defaultValue={Number(t.monetary_value) || ''} placeholder="0" onBlur={e => Number(e.target.value || 0) !== Number(t.monetary_value || 0) && save({ monetary_value: e.target.value || 0 })}/></label>
            <button type="button" className="btn btn-danger" onClick={() => setDel(true)}><Trash2 size={16}/> Delete task</button></>}
        </section>}
      </div>
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={remove} title="Delete task" message={`Delete "${t.title}"? This can't be undone.`} danger/>
    </Modal>
  );
};
