import { useCallback, useEffect, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { celebrate } from '../lib/celebrate';
import { finished } from '../lib/payday';
import { play } from '../lib/sound';
import { COLS, atStage, colsFor, dueLabel, prettyDay, stageOf, tasksChanged } from '../lib/tasks';
import { Check, ChevronDown, Film, Image, Pencil, Trash2 } from '../lib/icons';
import { AddLine } from './AddLine';
import { PlayButton, Player } from './DriveVideo';
import { EditField } from './EditField';
import { GiveAll, WhoButton } from './Give';
import { StageBar } from './TaskSheet';
import { When, Who } from './TaskPicks';
import { Confirm, Spinner, fmtCurrency, toast } from './ui';

// One video. The coloured tag says where it is; tap anything to change it right here.
const Video = ({ v, i, admin, own, team, put, remove }) => {
  const [open, setOpen] = useState(null), { setTaskId } = useWorkspace(), flip = (k) => setOpen(open === k ? null : k), done = v.status === 'done', now = stageOf(v);
  return <li className={`vid st-${now} ${open ? 'on' : ''}`}><div className="vid-row">
    <button type="button" className="kc-tick" data-quiet disabled={!own} aria-pressed={done} aria-label={done ? `Open ${v.title} again` : `Mark ${v.title} completed`} onClick={e => put(v, { status: done ? 'in_progress' : 'done' }, e)}>{done ? <Check size={15} strokeWidth={3.5}/> : <em>{i + 1}</em>}</button>
    <button type="button" className="vid-name" disabled={!own} onClick={() => admin ? flip('all') : setTaskId(v.id)}><b>{v.title}</b>{(v.due_date || v.posted_on || v.shoot_day || Number(v.monetary_value) > 0) && <small>{[now === 'posted' && v.posted_on && `posted ${prettyDay(v.posted_on, { weekday: 'short', day: 'numeric', month: 'short' })}`, now === 'todo' && v.shoot_day && `shoot ${prettyDay(v.shoot_day, { weekday: 'short', day: 'numeric', month: 'short' })}`, now !== 'posted' && v.due_date && `due ${dueLabel(v.due_date).replace(/^T/, 't')}`, Number(v.monetary_value) > 0 && fmtCurrency(v.monetary_value)].filter(Boolean).join(' · ')}</small>}</button>
    <button type="button" className={`vid-stage s-${now}`} disabled={!own} aria-expanded={open === 'stage'} aria-label={`${v.title} is ${COLS.find(x => x.key === now).label}. Change`} onClick={() => flip('stage')}>{COLS.find(x => x.key === now).label}{own && <ChevronDown size={14}/>}</button>
    {v.drive_link && <PlayButton title={v.title} open={open === 'watch'} onClick={() => flip('watch')}/>}
    <WhoButton name t={v}/>
    {admin && <button type="button" className="vid-edit" aria-expanded={open === 'all'} aria-label={`Edit ${v.title}`} onClick={() => flip('all')}><Pencil size={18}/> Edit</button>}</div>
    {open === 'watch' && <div className="vid-open"><Player link={v.drive_link} title={v.title}/></div>}
    {open === 'stage' && <div className="vid-open"><StageBar status={now} cols={colsFor({ kind: v.kind })} onPick={(s, e) => { put(v, { status: s }, e); setOpen(null); }}/></div>}
    {open === 'all' && <div className="vid-open"><div><h5>Who</h5><Who people={team} value={v.assigned_to} onChange={id => { const p = team.find(x => x.id === id); put(v, { assigned_to: id }, null, { assignee_name: p?.name || null, assignee_initials: p?.avatar_initials || null }); if (p) toast.success(`${p.name.split(' ')[0]} has it now`); }}/></div>
      <div><h5>When</h5><When confirm value={v.due_date} onChange={due_date => put(v, { due_date })}/></div>
      <EditField label="Name" value={v.title} required maxLength={255} onSave={title => put(v, { title })}/><EditField label="Pay" type="number" min="0" inputMode="decimal" placeholder="0" value={Number(v.monetary_value) || ''} onSave={x => put(v, { monetary_value: x || 0 })}/>
      <div className="vid-acts"><button type="button" className="pick" onClick={() => setTaskId(v.id)}>Drive link, client and comments</button><button type="button" className="pick bad" onClick={() => remove(v)}><Trash2 size={17}/> Delete</button></div></div>}</li>;
};

export const Videos = ({ c, team, admin, me, setC, load, title = true, kind = 'video' }) => {
  const [give, setGive] = useState(null), [del, setDel] = useState(null);
  const put = async (v, patch, e, shown) => {
    const r = e?.currentTarget?.getBoundingClientRect(); if (['done', 'posted'].includes(patch.status)) celebrate(r && r.left + r.width / 2, r && r.top); else if (patch.status) play('stage', COLS.findIndex(x => x.key === patch.status));
    setC(o => ({ ...o, video_list: o.video_list.map(x => x.id === v.id ? { ...x, ...patch, ...(patch.status && atStage(patch.status)), ...shown } : x) }));
    try { const t = await api.put(`/tasks/${v.id}`, patch); if (patch.status && v.status !== 'done') finished(t, me); tasksChanged(); return true; } catch (err) { toast.error(err.message); load(); return false; }
  };
  const add = async (name) => { setC(await api.post(`/board/cards/${c.id}/videos`, { title: name, assigned_to: give, kind })); play('stage', 1); tasksChanged(); };
  const stat = kind === 'static', list = c.video_list.filter(v => (v.kind === 'static') === stat), nobody = list.filter(v => v.status !== 'done' && !v.assigned_to).length, n = list.filter(v => v.status === 'done').length;
  return <section className="card-part">{title && <h4>{stat ? <Image size={20}/> : <Film size={20}/>} {stat ? 'Static posts' : 'Videos'}{list.length > 0 && <span>{n} of {list.length} finished</span>}</h4>}
    {list.length > 0 && <div className="part-bar">{['posted', 'done', 'review', 'in_progress', 'uploaded', 'shot'].map(s => { const k = list.filter(v => stageOf(v) === s).length; return k ? <i key={s} className={`s-${s}`} style={{ flexGrow: k }}/> : null; })}<i className="s-todo" style={{ flexGrow: list.filter(v => stageOf(v) === 'todo').length, flexShrink: 1 }}/></div>}
    {list.length > 0 && <div className="vid-sum">{COLS.map(x => [x, list.filter(v => stageOf(v) === x.key).length]).filter(([, k]) => k).map(([x, k]) => <span key={x.key}><i className={`s-${x.key}`}/>{k} {x.label.toLowerCase()}</span>)}{admin && !stat && n < list.length && <GiveAll card={c.id} n={nobody} label={nobody ? null : 'Give all to someone'}/>}</div>}
    <ul className="vids">{list.map((v, i) => <Video key={v.id} v={v} i={i} admin={admin} own={admin || v.assigned_to === me.id} team={team} put={put} remove={setDel}/>)}</ul>
    {admin && <AddLine label={give ? `Add for ${team.find(p => p.id === give)?.name.split(' ')[0]}` : stat ? 'Add static post' : 'Add video'} placeholder={stat ? 'Add a static post' : 'Add a video'} onAdd={add}><p className="add-hint">Who makes it?</p><Who people={team} value={give} onChange={setGive}/></AddLine>}
    {!admin && !list.length && <p className="quiet">{stat ? 'No static posts here yet.' : 'No videos here yet.'}</p>}
    <Confirm open={!!del} onClose={() => setDel(null)} title={stat ? 'Delete static post' : 'Delete video'} message={`Delete "${del?.title}"? This can't be undone.`} danger onConfirm={async () => { await api.delete(`/tasks/${del.id}`); tasksChanged(); load(); }}/></section>;
};

// The videos of one card, on their own
export const CardVideos = ({ id, team, kind }) => {
  const { user } = useAuth(), [c, setC] = useState(null), load = useCallback(() => api.get(`/board/cards/${id}`).then(setC).catch(e => toast.error(e.message)), [id]);
  useEffect(() => { load(); window.addEventListener('fm:tasks', load); return () => window.removeEventListener('fm:tasks', load); }, [load]);
  return c ? <Videos c={c} team={team} admin={user.role === 'admin'} me={user} setC={setC} load={load} title={false} kind={kind}/> : <div className="center-pad"><Spinner/></div>;
};
