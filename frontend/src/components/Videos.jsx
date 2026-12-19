import { useCallback, useEffect, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { celebrate } from '../lib/celebrate';
import { finished } from '../lib/payday';
import { play } from '../lib/sound';
import { COLS, dueLabel, tasksChanged } from '../lib/tasks';
import { Check, ChevronDown, Film, Pencil, Trash2 } from '../lib/icons';
import { AddLine } from './AddLine';
import { EditField } from './EditField';
import { StageBar } from './TaskSheet';
import { When, Who } from './TaskPicks';
import { Avatar, Confirm, Spinner, fmtCurrency, toast } from './ui';

// One video. The coloured tag says where it is; tap anything to change it right here.
const Video = ({ v, i, admin, own, team, put, remove }) => {
  const [open, setOpen] = useState(null), { setTaskId } = useWorkspace(), flip = (k) => setOpen(open === k ? null : k), done = v.status === 'done';
  return <li className={`vid st-${v.status} ${open ? 'on' : ''}`}><div className="vid-row">
    <button type="button" className="kc-tick" data-quiet disabled={!own} aria-pressed={done} aria-label={done ? `Open ${v.title} again` : `Mark ${v.title} completed`} onClick={e => put(v, { status: done ? 'in_progress' : 'done' }, e)}>{done ? <Check size={15} strokeWidth={3.5}/> : <em>{i + 1}</em>}</button>
    <button type="button" className="vid-name" disabled={!own} onClick={() => admin ? flip('all') : setTaskId(v.id)}><b>{v.title}</b>{(v.due_date || Number(v.monetary_value) > 0) && <small>{[v.due_date && `due ${dueLabel(v.due_date).replace(/^T/, 't')}`, Number(v.monetary_value) > 0 && fmtCurrency(v.monetary_value)].filter(Boolean).join(' · ')}</small>}</button>
    <button type="button" className={`vid-stage s-${v.posted && done ? 'posted' : v.status}`} disabled={!own} aria-expanded={open === 'stage'} aria-label={`${v.title} is ${COLS.find(x => x.key === v.status).label}. Change`} onClick={() => flip('stage')}>{v.posted && done ? 'Posted' : COLS.find(x => x.key === v.status).label}{own && <ChevronDown size={14}/>}</button>
    {admin ? <button type="button" className="vid-who" aria-expanded={open === 'who'} aria-label={v.assignee_name ? `${v.assignee_name} has it. Change` : 'Give it to someone'} onClick={() => flip('who')}><Avatar initials={v.assignee_initials || '?'} size="md"/></button> : v.assignee_name && <span title={v.assignee_name}><Avatar initials={v.assignee_initials} size="md"/></span>}
    {admin && <button type="button" className="vid-edit" aria-expanded={open === 'all'} aria-label={`Edit ${v.title}`} onClick={() => flip('all')}><Pencil size={20}/></button>}</div>
    {open === 'stage' && <div className="vid-open"><StageBar status={v.status} onPick={(s, e) => { put(v, { status: s }, e); setOpen(null); }}/></div>}
    {open === 'who' && <div className="vid-open"><Who people={team} value={v.assigned_to} onChange={id => { const p = team.find(x => x.id === id); setOpen(null); put(v, { assigned_to: id }, null, { assignee_name: p?.name || null, assignee_initials: p?.avatar_initials || null }); if (p) toast.success(`${p.name.split(' ')[0]} has it now`); }}/></div>}
    {open === 'all' && <div className="vid-open"><EditField label="Name" value={v.title} required maxLength={255} onSave={title => put(v, { title })}/><EditField label="Pay" type="number" min="0" inputMode="decimal" placeholder="0" value={Number(v.monetary_value) || ''} onSave={x => put(v, { monetary_value: x || 0 })}/>
      <div><h5>When</h5><When confirm value={v.due_date} onChange={due_date => put(v, { due_date })}/></div>
      <div className="vid-acts"><button type="button" className="pick" onClick={() => setTaskId(v.id)}>Comments and details</button><button type="button" className="pick bad" onClick={() => remove(v)}><Trash2 size={17}/> Delete</button></div></div>}</li>;
};

export const Videos = ({ c, team, admin, me, setC, load, title = true }) => {
  const [give, setGive] = useState(null), [del, setDel] = useState(null);
  const put = async (v, patch, e, shown) => {
    const r = e?.currentTarget?.getBoundingClientRect(); if (patch.status === 'done') celebrate(r && r.left + r.width / 2, r && r.top); else if (patch.status) play('stage', COLS.findIndex(x => x.key === patch.status));
    setC(o => ({ ...o, video_list: o.video_list.map(x => x.id === v.id ? { ...x, ...patch, ...shown } : x) }));
    try { const t = await api.put(`/tasks/${v.id}`, patch); if (patch.status === 'done') finished(t, me); tasksChanged(); return true; } catch (err) { toast.error(err.message); load(); return false; }
  };
  const add = async (name) => { setC(await api.post(`/board/cards/${c.id}/videos`, { title: name, assigned_to: give })); play('stage', 1); tasksChanged(); };
  const list = c.video_list, n = list.filter(v => v.status === 'done').length;
  return <section className="card-part">{title && <h4><Film size={20}/> Videos{list.length > 0 && <span>{n} of {list.length} finished</span>}</h4>}
    {list.length > 0 && <div className="part-bar">{['done', 'review', 'in_progress'].map(s => { const k = list.filter(v => v.status === s).length; return k ? <i key={s} className={`s-${s}`} style={{ flexGrow: k }}/> : null; })}<i style={{ flexGrow: list.filter(v => v.status === 'todo').length, flexShrink: 1 }}/></div>}
    <ul className="vids">{list.map((v, i) => <Video key={v.id} v={v} i={i} admin={admin} own={admin || v.assigned_to === me.id} team={team} put={put} remove={setDel}/>)}</ul>
    {admin && <AddLine label={give ? `Add for ${team.find(p => p.id === give)?.name.split(' ')[0]}` : 'Add video'} placeholder="Add a video" onAdd={add}><p className="add-hint">Who makes it?</p><Who people={team} value={give} onChange={setGive}/></AddLine>}
    {!admin && !list.length && <p className="quiet">No videos here yet.</p>}
    <Confirm open={!!del} onClose={() => setDel(null)} title="Delete video" message={`Delete "${del?.title}"? This can't be undone.`} danger onConfirm={async () => { await api.delete(`/tasks/${del.id}`); tasksChanged(); load(); }}/></section>;
};

// The videos of one card, on their own
export const CardVideos = ({ id, team }) => {
  const { user } = useAuth(), [c, setC] = useState(null), load = useCallback(() => api.get(`/board/cards/${id}`).then(setC).catch(e => toast.error(e.message)), [id]);
  useEffect(() => { load(); window.addEventListener('fm:tasks', load); return () => window.removeEventListener('fm:tasks', load); }, [load]);
  return c ? <Videos c={c} team={team} admin={user.role === 'admin'} me={user} setC={setC} load={load} title={false}/> : <div className="center-pad"><Spinner/></div>;
};
