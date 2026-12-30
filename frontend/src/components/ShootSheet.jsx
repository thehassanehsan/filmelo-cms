import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { play } from '../lib/sound';
import { celebrate } from '../lib/celebrate';
import { onColor } from '../lib/color';
import { prettyDay, stageOf, tasksChanged } from '../lib/tasks';
import { clock, isShot, isUp, shootWords, tally } from '../lib/shoots';
import { ArrowRight, Camera, Check, ChevronDown, ExternalLink, Plus, Trash2, Upload, X } from '../lib/icons';
import { AddLine } from './AddLine';
import { BrandFace } from './BrandFace';
import { EditField } from './EditField';
import { Stage } from './Fold';
import { Row } from './TaskSheet';
import { When, Who } from './TaskPicks';
import { TimePick } from './TimePick';
import { Avatar, Confirm, Modal, PrivateTag, Spinner, plural, toast } from './ui';

// Videos already on the brand's boards that still need filming, to tick onto this shoot
const FromBoard = ({ s, run, onDone }) => {
  const [d, setD] = useState(null), [on, setOn] = useState([]), [busy, setBusy] = useState(false);
  useEffect(() => { api.get(`/shoots/${s.id}/choices`).then(setD).catch(e => toast.error(e.message)); }, [s.id]);
  if (!d) return <div className="center-pad"><Spinner/></div>;
  const l = d.projects.filter(p => p.videos.length).sort((a, b) => (b.id === d.home) - (a.id === d.home)), flip = (id) => setOn(o => o.includes(id) ? o.filter(x => x !== id) : [...o, id]);
  if (!l.length) return <p className="quiet">Every video on {s.brand.name}’s boards is already filmed or on this shoot. <button type="button" className="few-more" onClick={onDone}>Close</button></p>;
  return <div className="from-board">{l.map(p => <section key={p.id}><h5>{p.title}</h5><div className="picks wrap" role="group" aria-label={p.title}>{p.videos.map(v => <button type="button" key={v.id} className="pick two-line" aria-pressed={on.includes(v.id)} onClick={() => flip(v.id)}>{on.includes(v.id) && <Check size={17} strokeWidth={3}/>}<span><b>{v.title}</b>{v.shoot_day && <small>On the shoot of {prettyDay(v.shoot_day, { day: 'numeric', month: 'short' })}</small>}</span></button>)}</div></section>)}
    <div className="edit-acts"><button type="button" className="edit-save" disabled={!on.length || busy} onClick={async () => { setBusy(true); if (await run(() => api.post(`/shoots/${s.id}/videos`, { ids: on }))) onDone(); else setBusy(false); }}><Check size={18} strokeWidth={3}/> Add {on.length || ''} to this shoot</button><button type="button" className="edit-cancel" onClick={onDone}><X size={18}/> Cancel</button></div></div>;
};

// One video of the day. Shot and Uploaded are two big ticks; after that it shows where the editing is.
const ShootVideo = ({ s, v, can, admin, stage, run, projects, me }) => {
  const [open, setOpen] = useState(false), { setTaskId } = useWorkspace(), later = v.status !== 'todo', shot = isShot(v), up = isUp(v), mine = admin || v.assigned_to === me.id;
  const put = async (project_id) => { if (await run(() => api.put(`/tasks/${v.id}`, { project_id }).then(() => api.get(`/shoots/${s.id}`)))) setOpen(false); };
  return <li className={`sv ${up ? 'is-up' : shot ? 'is-shot' : ''}`}><div className="sv-row"><button type="button" className="sv-name" disabled={!mine} onClick={() => setTaskId(v.id)}><b>{v.title}</b>{v.assignee_name && <small>{v.assignee_name.split(' ')[0]} edits it</small>}</button>
    {later ? <Stage status={stageOf(v)}/> : <div className="sv-ticks"><button type="button" data-quiet className="tick-shot" disabled={!can} aria-pressed={shot} aria-label={`${v.title}: shot`} onClick={e => stage(shot ? 'todo' : 'shot', [v.id], e)}>{shot ? <Check size={18} strokeWidth={3.2}/> : <Camera size={18}/>} Shot</button><button type="button" data-quiet className="tick-up" disabled={!can} aria-pressed={up} aria-label={`${v.title}: uploaded`} onClick={e => stage(up ? 'shot' : 'uploaded', [v.id], e)}>{up ? <Check size={18} strokeWidth={3.2}/> : <Upload size={18}/>} Uploaded</button></div>}</div>
    {admin ? <button type="button" className={`sv-on ${v.project_id ? '' : 'none'}`} aria-expanded={open} onClick={() => setOpen(!open)}>{v.project_id ? <>On the board: <b>{v.project_title}</b></> : <b>Not on a board yet. Choose the project</b>} <ChevronDown size={16}/></button> : <p className="sv-on">{v.project_id ? <>On the board: <b>{v.project_title}</b></> : 'Not on a board yet'}</p>}
    {open && <div className="sv-open"><div className="picks wrap" role="group" aria-label={`Project for ${v.title}`}>{(projects || []).map(p => <button type="button" key={p.id} className="pick" aria-pressed={v.project_id === p.id} onClick={() => put(p.id)}>{p.title}</button>)}{projects && !projects.length && <p className="quiet">{s.brand.name} has no project yet. Make one with New, then link it here.</p>}</div><button type="button" className="few-more" onClick={() => run(() => api.delete(`/shoots/${s.id}/videos/${v.id}`))}>{v.project_id ? 'Take it off this shoot' : 'Remove it'}</button></div>}</li>;
};

export const ShootSheet = ({ id, onClose }) => {
  const { user } = useAuth(), admin = user.role === 'admin', [s, setS] = useState(null), [open, setOpen] = useState(null), [pick, setPick] = useState(false), [del, setDel] = useState(false), [projects, setProjects] = useState(null), close = useRef(onClose); close.current = onClose;
  const users = useGet(['/users'])?.[0], team = (users || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending);
  const load = useCallback(() => api.get(`/shoots/${id}`).then(setS).catch(e => { toast.error(e.message); close.current(); }), [id]);
  useEffect(() => { load(); window.addEventListener('fm:tasks', load); return () => window.removeEventListener('fm:tasks', load); }, [load]);
  useEffect(() => { if (admin) api.get(`/shoots/${id}/choices`).then(d => setProjects(d.projects)).catch(() => {}); }, [id, admin]);
  const run = async (go) => { try { const r = await go(); if (r?.id === id) setS(r); tasksChanged(); return true; } catch (e) { toast.error(e.message); load(); return false; } };
  if (!s) return <Modal open onClose={onClose} title="Shoot"><div className="center-pad"><Spinner/></div></Modal>;
  const save = async (body, shut) => { const ok = await run(() => api.put(`/shoots/${id}`, body)); if (ok && shut) setOpen(null); return ok; }, flip = (k) => admin ? () => setOpen(open === k ? null : k) : null;
  const can = admin || s.on_it, n = tally(s), waiting = s.videos.filter(v => v.status === 'todo'), people = s.crew.map(u => u.id);
  const stage = (to, ids, e) => { const r = e?.currentTarget?.getBoundingClientRect(); if (to === 'uploaded' && (!ids || n.up + ids.length >= n.all)) celebrate(r && r.left + r.width / 2, r && r.top); else play('stage', to === 'todo' ? 0 : to === 'shot' ? 1 : 2); return run(() => api.put(`/shoots/${id}/stage`, { stage: to, ids })); };
  const left = waiting.filter(v => !isShot(v)), toUp = waiting.filter(v => isShot(v) && !isUp(v)), color = s.brand.color || '#3A4254';
  return <Modal open onClose={onClose} title={s.title} size={`modal-task modal-shoot ${admin ? 'own-title' : ''}`}><div className="task-sheet shoot-sheet" style={{ '--b': color, '--on-b': onColor(color) }}>
    {admin && <EditField big area rows={1} label="Name of the shoot" required maxLength={200} value={s.title} onSave={v => save({ title: v })}/>}
    <div className="shoot-head"><BrandFace brand={s.brand} size={56}/><span><b>{s.brand.name}<PrivateTag on={s.is_private}/></b><small>{shootWords(s)}</small></span></div>
    <div className="task-rows"><Row label="When" value={prettyDay(s.day, { weekday: 'long', day: 'numeric', month: 'long' })} open={open === 'when'} onOpen={flip('when')}><When confirm value={s.day} onChange={v => v && save({ day: v }, true)}/></Row>
      <Row label="Time" value={clock(s.start_time) || 'Not set'} open={open === 'time'} onOpen={flip('time')}><TimePick confirm value={s.start_time} onChange={v => save({ start_time: v }, true)}/></Row>
      <Row label="Where" value={s.place || 'Not set'} open={open === 'where'} onOpen={flip('where')}><EditField label="Place" value={s.place || ''} maxLength={200} placeholder="At the restaurant" onSave={v => save({ place: v }, true)}/></Row>
      <Row label="Who" value={s.crew.length ? <span className="shoot-crew">{s.crew.slice(0, 4).map(u => <Avatar key={u.id} initials={u.avatar_initials || u.name[0]} size="sm"/>)}<em>{s.crew.map(u => u.name.split(' ')[0]).join(', ')}</em></span> : 'Nobody yet'} open={open === 'who'} onOpen={flip('who')}><p className="add-hint">They get a notification, and can tick what is shot and uploaded.</p><Who people={team} many value={people} onChange={p => save({ people: people.includes(p) ? people.filter(x => x !== p) : [...people, p] })}/></Row></div>
    <section className="shoot-videos"><h4><Camera size={21}/> Videos to shoot{n.all > 0 && <span>{n.all}</span>}</h4>
      {can && left.length > 1 && <button type="button" className="btn btn-primary btn-lg" onClick={e => stage('shot', left.map(v => v.id), e)}><Check size={18} strokeWidth={3}/> Everything is shot</button>}
      {can && !left.length && toUp.length > 1 && <button type="button" className="btn btn-primary btn-lg" onClick={e => stage('uploaded', null, e)}><Upload size={18}/> All footage is uploaded</button>}
      {s.videos.length > 0 && <ul>{s.videos.map(v => <ShootVideo key={v.id} s={s} v={v} can={can} admin={admin} stage={stage} run={run} projects={projects} me={user}/>)}</ul>}
      {!s.videos.length && <p className="quiet">{admin ? 'Add what you’ll film that day.' : 'No videos listed yet.'}</p>}
      {admin && <AddLine label="Add video" placeholder="Add a video, like Mocha cappuccino" onAdd={async t => { const r = await api.post(`/shoots/${id}/videos`, { titles: [t] }); setS(r); play('stage', 1); tasksChanged(); }}/>}
      {admin && (pick ? <FromBoard s={s} run={run} onDone={() => setPick(false)}/> : <button type="button" className="btn btn-secondary" onClick={() => setPick(true)}><Plus size={17} strokeWidth={3}/> Pick from {s.brand.name}’s board</button>)}</section>
    {(can || s.footage_link) && <section className="shoot-link"><h4><Upload size={20}/> Raw footage</h4>{s.footage_link && <a className="btn btn-secondary" href={s.footage_link} target="_blank" rel="noopener noreferrer">Open the footage <ExternalLink size={16}/></a>}{admin && <EditField label="Link to the Drive folder" type="url" inputMode="url" value={s.footage_link || ''} placeholder="https://drive.google.com" onSave={v => save({ footage_link: v })}/>}</section>}
    {admin ? <EditField area label="Notes for the day" rows={2} value={s.note} placeholder="Props, who to ask for, shots the client wants" onSave={v => save({ note: v })}/> : s.note && <p className="task-text selectable">{s.note}</p>}
    {admin && <div className="card-end"><button type="button" className="btn btn-danger" onClick={() => setDel(true)}><Trash2 size={16}/> Delete shoot</button></div>}
    <Confirm open={del} onClose={() => setDel(false)} title="Delete shoot" message={`Delete “${s.title}”? ${s.videos.length ? 'Its videos stay on their boards.' : 'This can’t be undone.'}`} danger onConfirm={async () => { await api.delete(`/shoots/${id}`); onClose(); setTimeout(tasksChanged); toast.success('Shoot deleted'); }}/></div></Modal>;
};

// On Home: today's and tomorrow's shoots, for whoever should know
export const ShootSoon = ({ list, base, now }) => { const { user } = useAuth(), mine = (list || []).filter(s => user.role === 'admin' || s.on_it); return !mine.length ? null : <section className="shoot-soon" aria-label="Shoots coming up">{mine.map(s => <Link key={s.id} to={`${base}/shoots?shoot=${s.id}`} style={{ '--b': s.brand.color || '#3A4254', '--on-b': onColor(s.brand.color || '#3A4254') }}><Camera size={30}/><span><b>{s.title}</b><small>{[s.day === now ? 'Today' : 'Tomorrow', clock(s.start_time), s.place, plural(s.videos.length, 'video')].filter(Boolean).join(', ')}</small></span><ArrowRight size={22}/></Link>)}</section>; };
