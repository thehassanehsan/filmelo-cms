import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { play } from '../lib/sound';
import { isFree, tasksChanged } from '../lib/tasks';
import { takeTask } from '../lib/take';
import { Plus } from '../lib/icons';
import { Avatar, Modal, Spinner, fmtCurrency, toast } from './ui';

const hold = (e) => e.stopPropagation(), still = { onPointerDown: hold, onMouseDown: hold, onTouchStart: hold, onKeyDown: hold };

// Whose it is. For an admin, one tap gives it to someone, wherever the task is shown.
export const WhoButton = ({ t, name = false }) => {
  const { user } = useAuth(), { setGive } = useWorkspace(), first = t.assignee_name?.split(' ')[0], [busy, setBusy] = useState(false);
  if (user.role !== 'admin' && isFree(t)) return <button type="button" className="who-chip take" {...still} aria-label={`Take ${t.title}`} disabled={busy} onClick={async e => { e.stopPropagation(); setBusy(true); await takeTask(t); setBusy(false); }}>Take it</button>;
  if (user.role !== 'admin') return t.assignee_name ? <span className="who-chip" title={t.assignee_name}><Avatar initials={t.assignee_initials || t.assignee_name[0]} size="sm"/>{name && <span>{t.assigned_to === user.id ? 'You' : first}</span>}</span> : null;
  return <button type="button" className={`who-chip ${first ? '' : 'none'}`} {...still} aria-label={first ? `${t.assignee_name} has ${t.title}. Change` : `Assign ${t.title}`} title={first ? `${t.assignee_name}. Tap to change` : 'Assign'} onClick={e => { e.stopPropagation(); setGive({ list: [t] }); }}>
    {first ? <><Avatar initials={t.assignee_initials || first[0]} size="sm"/>{name && <span>{first}</span>}</> : <><Plus size={15} strokeWidth={3.5}/> Assign</>}</button>;
};

// The same for a whole project: everything still open without a person
export const GiveAll = ({ card, n, label }) => { const { setGive } = useWorkspace(); return <button type="button" className="who-chip none all" {...still} onClick={e => { e.stopPropagation(); setGive({ card }); }}><Plus size={15} strokeWidth={3.5}/> {label || (n === 1 ? '1 needs a person' : `${n} need a person`)}</button>; };

export const GiveSheet = ({ give, onClose }) => {
  const { setTaskId } = useWorkspace(), got = useGet(['/users', '/tasks']), [card, setCard] = useState(null), [busy, setBusy] = useState(null), [only, setOnly] = useState(true);
  useEffect(() => { if (give.card) api.get(`/board/cards/${give.card}`).then(setCard).catch(e => { toast.error(e.message); onClose(); }); }, [give.card]); // eslint-disable-line react-hooks/exhaustive-deps
  const open = card?.video_list.filter(v => v.status !== 'done') || [], free = open.filter(v => !v.assigned_to), list = give.list || (only && free.length ? free : open), one = list.length === 1 ? list[0] : null;
  if (!got || (give.card && !card)) return <Modal open onClose={onClose} title="Who makes it?"><div className="center-pad"><Spinner/></div></Modal>;
  const people = got[0].filter(u => u.role !== 'client' && u.is_active !== false && !u.pending).map(u => ({ ...u, open: got[1].filter(t => t.assigned_to === u.id && t.status !== 'done').length }));
  const to = async (p) => {
    setBusy(p?.id || 'none');
    try { await api.put('/tasks/give', { ids: list.map(t => t.id), assigned_to: p?.id || null }); play('stage', 2); onClose(); tasksChanged(); toast.success(p ? `${p.name.split(' ')[0]} has ${one ? 'it' : `${list.length} videos`} now` : 'Nobody has it now'); } catch (e) { toast.error(e.message); setBusy(null); }
  };
  return <Modal open onClose={onClose} title={one || !list.length ? 'Who makes it?' : 'Who makes them?'} size="modal-give" footer={<button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>}>
    <p className="give-what">{one ? one.title : card && <><b>{card.title}</b>, {list.length} {list.length === 1 ? 'video' : 'videos'}</>}</p>
    {free.length > 0 && free.length < open.length && <div className="two give-scope" role="group" aria-label="Which videos"><button type="button" aria-pressed={only} onClick={() => setOnly(true)}>Without a person <b>{free.length}</b></button><button type="button" aria-pressed={!only} onClick={() => setOnly(false)}>All open <b>{open.length}</b></button></div>}
    {!list.length ? <p className="quiet">Every video here is finished.</p> : <div className="give-people">{people.map(p => <button type="button" key={p.id} disabled={!!busy} aria-pressed={!!one && one.assigned_to === p.id} onClick={() => to(p)}>{busy === p.id ? <Spinner/> : <Avatar initials={p.avatar_initials || p.name[0]} size="lg"/>}<span><b>{p.name}</b><small>{p.open ? `${p.open} open ${p.open === 1 ? 'task' : 'tasks'}` : 'Free right now'}{Number(p.flat_rate) ? ` · ${fmtCurrency(p.flat_rate)} each` : ''}</small></span></button>)}</div>}
    <div className="vid-acts" style={{ marginTop: '1rem' }}>{one?.assigned_to && <button type="button" className="pick" onClick={() => to(null)}>Take it off {one.assignee_name?.split(' ')[0] || 'them'}</button>}{one && <button type="button" className="pick" onClick={() => { onClose(); setTaskId(one.id); }}>Date, pay and everything else</button>}</div>
  </Modal>;
};
