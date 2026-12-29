import { Link } from 'react-router-dom';
import { homePath } from '../lib/worlds';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, At, Check, ChevronDown, ExternalLink, Flame, Hourglass, MessageSquare, Timer, Trash2, Trello } from '../lib/icons';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { celebrate } from '../lib/celebrate';
import { play } from '../lib/sound';
import { COLS, atStage, colsFor, dueDay, dueLabel, prettyDay, stageOf, tasksChanged } from '../lib/tasks';
import { finished } from '../lib/payday';
import { EditField } from './EditField';
import { MentionBox, Said, useNames } from './Mention';
import { TaskShoot } from './TaskShoot';
import { ForWhom, When, Who } from './TaskPicks';
import { TaskVideo } from './DriveVideo';
import { PickPost, linkPost } from './PostLink';
import { TaskPortal } from './Portal';
import { dropTask } from '../lib/take';
import { isLate } from './TaskLine';
import { Avatar, Confirm, Modal, PrivateTag, Spinner, fmtCurrency, timeAgo, toast } from './ui';

// The one obvious next step from where a task is now
export const nextStep = (t, admin) => t.posted ? null : ({ todo: t.shoot ? { to: 'shot', label: 'Mark shot' } : { to: 'in_progress', label: 'Start' }, shot: { to: 'uploaded', label: 'Footage uploaded' }, uploaded: { to: 'in_progress', label: 'Start editing' }, in_progress: { to: 'review', label: 'Send for review' }, review: admin ? { to: 'done', label: 'Approve' } : null, done: admin && t.client_id ? { to: 'posted', label: 'Mark posted' } : null })[stageOf(t)] || null;

// Where it is, as big steps
export const StageBar = ({ status, onPick, cols = COLS, off }) => {
  const at = cols.findIndex(c => c.key === status);
  return <div className={`stagebar n${cols.length}`} role="group" aria-label="Stage">{cols.map((c, i) => <button type="button" key={c.key} className={`${i < at ? 'past' : ''} st-${c.key}`} aria-pressed={i === at} disabled={off} onClick={(e) => i !== at && onPick(c.key, e)}><i>{i < at || (i === at && ['done', 'posted'].includes(c.key)) ? <Check size={16} strokeWidth={3}/> : i + 1}</i>{c.label}</button>)}</div>;
};

// One row that opens its choices in place
export const Row = ({ label, value, open, onOpen, late, children }) => <div className={`task-row ${open ? 'on' : ''}`} data-row={label}>
  {onOpen ? <button type="button" aria-expanded={open} onClick={onOpen}><span>{label}</span><b className={late ? 'late' : ''}>{value}</b><ChevronDown size={18}/></button> : <div><span>{label}</span><b className={late ? 'late' : ''}>{value}</b></div>}
  {open && children}</div>;

const NOBODY = [];
export const TaskSheet = ({ id, onClose }) => {
  const { user } = useAuth(), { startFocus } = useWorkspace(), admin = user.role === 'admin';
  const [t, setT] = useState(() => (api.peek('/tasks') || []).find(x => x.id === id) || null), [notes, setNotes] = useState(null), [open, setOpen] = useState(null), [del, setDel] = useState(false);
  const lists = useGet(admin ? ['/projects', '/users', '/brands'] : ['/brands', '/users']), close = useRef(onClose); close.current = onClose;
  useEffect(() => { let on = true; const get = () => api.get(`/tasks/${id}`).then(x => { if (on) { setT(x); setNotes(x.comments || []); } }).catch(e => { if (on) { toast.error(e.status === 404 ? 'That task is no longer here' : e.message); close.current(); } }); get(); window.addEventListener('fm:tasks', get); return () => { on = false; window.removeEventListener('fm:tasks', get); }; }, [id]);

  const save = useCallback(async (patch, after) => {
    const before = t; setT(o => ({ ...o, ...patch, ...(patch.status && atStage(patch.status)) }));
    try { const r = await api.put(`/tasks/${id}`, patch); setT(o => ({ ...o, ...r })); tasksChanged(); after?.(r); return true; }
    catch (e) { setT(before); toast.error(e.message); return false; }
  }, [id, t]);
  const stage = (status, e) => {
    const before = t, r = e?.currentTarget?.getBoundingClientRect();
    if (['done', 'posted'].includes(status)) celebrate(r && r.left + r.width / 2, r && r.top); else play('stage', COLS.findIndex(c => c.key === status));
    save({ status }, r => { if (before.status !== 'done') finished(r, user); if (status === 'posted' && admin && r.client_id && !r.posted_on) setOpen('post'); });
  };
  const names = useNames(lists?.[1] || NOBODY);
  if (!t) return <Modal open onClose={onClose} title="Task"><div className="center-pad"><Spinner/></div></Modal>;

  const mine = t.mine !== false, team = (lists?.[1] || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), brandId = admin && t.client_id && (lists?.[2] || []).find(b => b.client_id === t.client_id)?.id, linked = (r) => { setT(o => ({ ...o, ...r })); setOpen(null); };
  const [projects, users, brands] = admin ? lists || [] : [], people = (users || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), rate = Number(people.find(u => u.id === t.assigned_to)?.flat_rate) || 0, next = nextStep(t, admin), due = dueDay(t), flip = (k) => () => setOpen(open === k ? null : k);
  const say = async (content, mentions) => { const c = await api.post(`/tasks/${id}/comments`, { content, mentions }); setNotes(l => [...(l || []), c]); play('stage', 2); if (mentions.length) toast.success(`${mentions.length === 1 ? team.find(p => p.id === mentions[0])?.name.split(' ')[0] || 'They' : `${mentions.length} people`} will get a notification`); };
  const remove = async () => { try { await api.delete(`/tasks/${id}`); onClose(); setTimeout(tasksChanged); toast.success('Task deleted'); } catch (e) { toast.error(e.message); } };
  return (
    <Modal open onClose={onClose} title={t.title} size={`modal-task ${admin ? 'own-title' : ''}`}>
      <div className="task-sheet">
        {admin && <EditField big area rows={1} label="Name of the task" required maxLength={255} value={t.title} onSave={v => save({ title: v })}/>}
        <StageBar status={stageOf(t)} cols={colsFor(t)} onPick={mine ? stage : () => {}} off={!mine}/>
        {!mine && <p className="task-wait"><At size={20}/> {t.assignee_name ? `${t.assignee_name.split(' ')[0]} has this one` : 'Nobody has this one yet'}. You were mentioned, so you can read it and answer below.</p>}
        {next && mine && <div className="task-next"><button className="btn btn-primary btn-lg" onClick={e => stage(next.to, e)}>{next.label} <ArrowRight size={18}/></button>{t.status === 'review' && <button className="btn btn-secondary btn-lg" onClick={e => stage('in_progress', e)}>Needs changes</button>}</div>}
        {!next && mine && t.status === 'review' && <p className="task-wait"><Hourglass size={20}/> Waiting for someone to approve it.</p>}
        <div className="task-rows">
          <Row label="Who" value={t.assignee_name || 'Nobody yet'} open={open === 'who'} onOpen={admin ? flip('who') : null}><Who people={people} value={t.assigned_to} onChange={v => { const p = people.find(x => x.id === v); save({ assigned_to: v, assignee_name: p?.name || null }, () => p && toast.success(`${p.name.split(' ')[0]} has it now`)); setOpen(null); }}/></Row>
          <Row label="When" late={isLate(t)} value={due ? `${dueLabel(due) === 'Today' || dueLabel(due) === 'Tomorrow' ? dueLabel(due) : prettyDay(due)}${isLate(t) ? ', late' : ''}` : 'No date'} open={open === 'when'} onOpen={admin ? flip('when') : null}><When confirm value={due} onChange={v => { save({ due_date: v }); setOpen(null); }}/></Row>
          <Row label="For" value={<>{[t.client_name, t.project_title].filter(Boolean).join(', ') || 'Nothing special'} <PrivateTag on={t.is_private}/></>} open={open === 'for'} onOpen={admin && projects ? flip('for') : null}>{projects && <ForWhom projects={projects} brands={brands} value={t.project_id} onChange={v => save({ project_id: v })}/>}</Row>
          {admin ? <Row label="Pay" value={Number(t.monetary_value) ? fmtCurrency(t.monetary_value) : 'Not set'} open={open === 'pay'} onOpen={flip('pay')}><EditField label="Pay for this task" type="number" min="0" inputMode="decimal" placeholder="0" value={Number(t.monetary_value) || ''} onSave={v => save({ monetary_value: v || 0 })}/>{rate > 0 && Number(t.monetary_value) !== rate && <button type="button" className="pick" onClick={() => save({ monetary_value: rate })}>Use {t.assignee_name?.split(' ')[0]}’s flat rate, {fmtCurrency(rate)}</button>}</Row>
            : Number(t.monetary_value) > 0 && <Row label="Pay" value={fmtCurrency(t.monetary_value)}/>}
          {(t.shoot || (admin && t.client_id && t.kind !== 'static')) && <Row label="Shoot" value={t.shoot ? `${prettyDay(t.shoot.day)}, ${t.shoot.title}` : 'Not on a shoot'} open={open === 'shoot'} onOpen={flip('shoot')}><TaskShoot t={t} admin={admin} onClose={onClose}/></Row>}
          {admin && t.project_id && <Row label="Client" value={t.viewers?.length ? `${t.viewers.map(v => v.name).join(', ')} can see it` : 'Not shown to a client'} open={open === 'client'} onOpen={flip('client')}><TaskPortal t={t}/></Row>}
          {t.status === 'done' && (brandId ? <Row label="Posted" value={t.posted_on ? prettyDay(t.posted_on, { weekday: 'short', day: 'numeric', month: 'short' }) : t.posted ? 'Which post was it?' : 'Link it to its post'} open={open === 'post'} onOpen={flip('post')}>
            {t.posted_on ? <div className="went-out">{t.post && <p>{String(t.post.caption || '').split('\n').find(x => x.trim()) || t.post.type}</p>}<div className="picks wrap">{t.post?.url && <a className="pick" href={t.post.url} target="_blank" rel="noopener noreferrer">See the post <ExternalLink size={16}/></a>}<Link className="pick" to={`/admin/posting?day=${t.posted_on}`} onClick={onClose}>See it on the calendar</Link><button type="button" className="pick" onClick={async () => { try { linked(await linkPost(t.id, {})); } catch (e) { toast.error(e.message); } }}>Not this one</button></div></div> : <PickPost t={t} brand={brandId} onDone={linked}/>}</Row>
            : t.posted_on && <Row label="Posted" value={prettyDay(t.posted_on, { weekday: 'short', day: 'numeric', month: 'short' })}/>)}
        </div>
        {(mine || t.drive_link) && <TaskVideo t={t} setT={setT} save={save} kind={t.kind} fixed={!mine}/>}
        {t.description && open !== 'more' && <p className="task-text selectable">{t.description}</p>}
        {t.notes && open !== 'more' && <p className="task-text selectable">{t.notes}</p>}
        <section className="task-talk"><h4><MessageSquare size={20}/> Comments</h4><MentionBox team={team} me={user} label="Write a comment" placeholder="Write a comment. Type @ to mention someone" button="Send" send={say}/>
          {notes?.slice().reverse().map(c => <div key={c.id} className="task-said"><Avatar initials={c.avatar_initials || c.user_name?.[0] || '?'} size="sm"/><div><b>{c.user_name}</b> <small>{timeAgo(c.created_at)}</small><p className="selectable"><Said text={c.content} names={names}/></p></div></div>)}</section>
        <button type="button" className="task-more" aria-expanded={open === 'more'} onClick={flip('more')}>More <ChevronDown size={17}/></button>
        {open === 'more' && <section className="task-extra">
          <div className="picks">{admin && <button type="button" className="pick" aria-pressed={t.priority === 'urgent'} onClick={() => save({ priority: t.priority === 'urgent' ? 'medium' : 'urgent' })}><Flame size={18}/> Urgent</button>}
            {t.status !== 'done' && mine && <button type="button" className="pick" onClick={() => { onClose(); startFocus(t); }}><Timer size={18}/> Focus timer</button>}
            {!admin && mine && t.client_id && ['todo', 'in_progress'].includes(t.status) && <button type="button" className="pick" onClick={() => { onClose(); dropTask(t); }}>Put it back on the board</button>}{t.card_id && <Link className="pick" to={`${homePath(user.role)}/trello?card=${t.card_id}`} onClick={onClose}><Trello size={18}/> See its card</Link>}</div>
          {admin && <><EditField area label="Details" value={t.description} rows={3} onSave={v => save({ description: v })}/>
            <EditField area label="Note for the team" value={t.notes} rows={2} onSave={v => save({ notes: v })}/>
            <button type="button" className="btn btn-danger" onClick={() => setDel(true)}><Trash2 size={16}/> Delete task</button></>}
        </section>}
      </div>
      <Confirm open={del} onClose={() => setDel(false)} onConfirm={remove} title="Delete task" message={`Delete "${t.title}"? This can't be undone.`} danger/>
    </Modal>
  );
};
