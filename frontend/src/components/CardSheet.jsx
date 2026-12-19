import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { celebrate } from '../lib/celebrate';
import { finished } from '../lib/payday';
import { play } from '../lib/sound';
import { cardColor, monthIn, onColor } from '../lib/color';
import { COLS, dueLabel, prettyDay, tasksChanged } from '../lib/tasks';
import { Archive, CalendarDays, Check, ExternalLink, Film, Flag, ListChecks, MessageSquare, Palette, Plus, Tag, Users, X } from '../lib/icons';
import { FLAGS, cardStyle } from './CardFace';
import { ColorWheel } from './ColorWheel';
import { EditField, SaveBar } from './EditField';
import { StageBar } from './TaskSheet';
import { When, Who } from './TaskPicks';
import { Avatar, Modal, PrivateTag, Spinner, fmtCurrency, timeAgo, toast } from './ui';

const cap = (s) => s[0].toUpperCase() + s.slice(1), esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Colour for this card, or for the whole month at once
const Paint = ({ c, onSave, onMonth, onClose }) => {
  const now = cardColor(c), [color, setColor] = useState(now || '#8B5CF6'), month = monthIn(c.title), changed = color !== now;
  return <div className={`card-panel ${changed ? 'is-dirty' : ''}`}><ColorWheel value={now} onChange={setColor}/>
    <div className="paint-try" style={{ '--k': color, color: onColor(color) }}>{c.title}</div>
    <div className="edit-acts"><button type="button" className="edit-save" onClick={() => onSave(color)}><Check size={18} strokeWidth={3}/> Use this colour</button>{month && <button type="button" className="edit-cancel" onClick={() => onMonth(month, color)}>Use it on every {cap(month)} card</button>}<button type="button" className="edit-cancel" onClick={onClose}><X size={18}/> Cancel</button>{c.color && <button type="button" className="edit-cancel" onClick={() => onSave(null)}>No own colour</button>}</div></div>;
};

const Tags = ({ c, known, onSave }) => {
  const [name, setName] = useState(''), [color, setColor] = useState('#F0509B'), [wheel, setWheel] = useState(false), has = (n) => c.labels.some(l => l.n.toLowerCase() === n.toLowerCase());
  const all = [...c.labels, ...known.filter(k => !has(k.n))], add = () => { if (!name.trim()) return; onSave([...c.labels.filter(l => l.n.toLowerCase() !== name.trim().toLowerCase()), { n: name.trim(), c: color }]); setName(''); setWheel(false); };
  return <div className={`card-panel ${name.trim() ? 'is-dirty' : ''}`}>
    {all.length > 0 && <div className="tag-list">{all.map(l => <button type="button" key={l.n} aria-pressed={has(l.n)} style={{ '--t': l.c, color: onColor(l.c) }} onClick={() => onSave(has(l.n) ? c.labels.filter(x => x.n.toLowerCase() !== l.n.toLowerCase()) : [...c.labels, { n: l.n, c: l.c }])}>{has(l.n) && <Check size={15} strokeWidth={3.5}/>}{l.n}</button>)}</div>}
    <div className="tag-new"><button type="button" className="tag-dot" style={{ background: color }} aria-label="Colour of the new tag" aria-expanded={wheel} onClick={() => setWheel(!wheel)}/><input className="form-input" value={name} maxLength={40} onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), add())} placeholder="New tag" aria-label="New tag"/></div>
    {wheel && <ColorWheel value={color} onChange={setColor}/>}
    {name.trim() && <SaveBar label="Add tag" onSave={add} onCancel={() => { setName(''); setWheel(false); }}/>}</div>;
};

// Type, then Add or Cancel
const AddLine = ({ label, placeholder, onAdd, children }) => {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), box = useRef();
  const add = async () => { if (!v.trim() || busy) return; setBusy(true); try { await onAdd(v.trim()); setV(''); box.current?.focus(); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  return <div className={`add-line ${v.trim() ? 'is-dirty' : ''}`}><div><Plus size={18} strokeWidth={3}/><input ref={box} value={v} maxLength={255} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), add())} placeholder={placeholder} aria-label={placeholder} enterKeyHint="done"/></div>{v.trim() && <>{children}<SaveBar label={label} busy={busy} onSave={add} onCancel={() => setV('')}/></>}</div>;
};

const Videos = ({ c, team, admin, me, setC, run }) => {
  const { setTaskId } = useWorkspace(), [who, setWho] = useState(null), [give, setGive] = useState(null);
  const put = async (v, patch) => { setC(o => ({ ...o, video_list: o.video_list.map(x => x.id === v.id ? { ...x, ...patch } : x) })); try { const r = await api.put(`/tasks/${v.id}`, patch); if (patch.status) finished(r, me); tasksChanged(); } catch (e) { toast.error(e.message); tasksChanged(); } };
  const tick = (v, e) => { const done = v.status !== 'done', r = e.currentTarget.getBoundingClientRect(); if (done) celebrate(r.left + r.width / 2, r.top); put(v, { status: done ? 'done' : 'in_progress' }); };
  const n = c.video_list.filter(v => v.status === 'done').length;
  return <section className="card-part"><h4><Film size={20}/> Videos{c.video_list.length > 0 && <span>{n} of {c.video_list.length} finished</span>}</h4>
    {c.video_list.length > 0 && <div className="part-bar"><i style={{ transform: `scaleX(${n / c.video_list.length})` }}/></div>}
    <ul className="vids">{c.video_list.map(v => { const own = admin || v.assigned_to === me.id; return <li key={v.id} className={v.status === 'done' ? 'is-done' : ''}>
      <div><button type="button" className="kc-tick" data-quiet disabled={!own} aria-pressed={v.status === 'done'} aria-label={v.status === 'done' ? `Open ${v.title} again` : `Mark ${v.title} completed`} onClick={e => tick(v, e)}><Check size={15} strokeWidth={3.5}/></button>
        <button type="button" className="vid-name" disabled={!own} onClick={() => setTaskId(v.id)}><b>{v.title}</b><small className={`st-${v.status}`}>{v.posted ? 'Posted' : COLS.find(x => x.key === v.status).label}{v.due_date ? ` · ${dueLabel(v.due_date)}` : ''}{Number(v.monetary_value) > 0 ? ` · ${fmtCurrency(v.monetary_value)}` : ''}</small></button>
        {admin ? <button type="button" className="vid-who" aria-expanded={who === v.id} aria-label={v.assignee_name ? `${v.assignee_name} has it. Change` : 'Give it to someone'} onClick={() => setWho(who === v.id ? null : v.id)}><Avatar initials={v.assignee_initials || '?'} size="md"/></button> : v.assignee_name && <span title={v.assignee_name}><Avatar initials={v.assignee_initials} size="md"/></span>}</div>
      {who === v.id && <Who people={team} value={v.assigned_to} onChange={id => { const p = team.find(x => x.id === id); setWho(null); put(v, { assigned_to: id, assignee_name: p?.name || null, assignee_initials: p?.avatar_initials || null }); if (p) toast.success(`${p.name.split(' ')[0]} has it now`); }}/>}</li>; })}</ul>
    {admin && <AddLine label={give ? `Add for ${team.find(p => p.id === give)?.name.split(' ')[0]}` : 'Add video'} placeholder="Add a video" onAdd={title => run(() => api.post(`/board/cards/${c.id}/videos`, { title, assigned_to: give }), () => play('stage', 1))}><p className="add-hint">Who makes it?</p><Who people={team} value={give} onChange={setGive}/></AddLine>}
    {!admin && !c.video_list.length && <p className="quiet">No videos on this card yet.</p>}</section>;
};

const Checks = ({ c, admin, run, setC }) => {
  const [extra, setExtra] = useState([]), [naming, setNaming] = useState(false), [edit, setEdit] = useState(null), names = [...new Set([...c.check_list.map(x => x.list), ...extra])], path = `/board/cards/${c.id}/checks`;
  const tick = (x) => { setC(o => ({ ...o, check_list: o.check_list.map(y => y.id === x.id ? { ...y, done: !x.done } : y) })); if (!x.done) play('stage', 3); run(() => api.put(`${path}/${x.id}`, { done: !x.done })).catch(() => {}); };
  return <>{(names.length ? names : ['Checklist']).map(name => { const list = c.check_list.filter(x => x.list === name), n = list.filter(x => x.done).length; return <section className="card-part" key={name}><h4><ListChecks size={21}/> {name}{list.length > 0 && <span>{n} of {list.length}</span>}</h4>
    {list.length > 0 && <div className="part-bar"><i style={{ transform: `scaleX(${n / list.length})` }}/></div>}
    <ul className="steps">{list.map(x => <li key={x.id}>{edit === x.id ? <EditStep x={x} onSave={text => run(() => api.put(`${path}/${x.id}`, { text }), () => setEdit(null))} onDelete={() => run(() => api.delete(`${path}/${x.id}`), () => setEdit(null))} onCancel={() => setEdit(null)}/> :
      <><button type="button" className="step" data-quiet aria-pressed={x.done} onClick={() => tick(x)}><i><Check size={15} strokeWidth={3.5}/></i><span>{x.text}</span></button>{admin && <button type="button" className="step-edit" onClick={() => setEdit(x.id)}>Edit</button>}</>}</li>)}</ul>
    <AddLine label="Add step" placeholder="Add a step" onAdd={text => run(() => api.post(path, { text, list: name }))}/></section>; })}
    {naming ? <div className="card-part"><AddLine label="Start this checklist" placeholder="Name of the checklist" onAdd={async n => { setExtra(e => [...e, n.slice(0, 80)]); setNaming(false); }}/></div> : names.length > 0 && <button type="button" className="more-link" onClick={() => setNaming(true)}><Plus size={16} strokeWidth={3}/> Another checklist</button>}</>;
};
const EditStep = ({ x, onSave, onDelete, onCancel }) => { const [v, setV] = useState(x.text); return <div className="edit is-dirty wide"><input className="form-input" autoFocus value={v} maxLength={300} aria-label="Step" onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && onSave(v)}/><div className="edit-acts"><button type="button" className="edit-save" onClick={() => onSave(v)} disabled={!v.trim()}><Check size={18} strokeWidth={3}/> Save</button><button type="button" className="edit-cancel" onClick={onCancel}><X size={18}/> Cancel</button><button type="button" className="edit-cancel bad" onClick={onDelete}>Delete step</button></div></div>; };

// Notes, with @ to call someone over
const Talk = ({ c, team, admin, me, run }) => {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), box = useRef(), others = team.filter(p => p.id !== me.id), at = /(^|\s)@([^@\n]{0,30})$/.exec(v), hit = at ? others.filter(p => p.name.toLowerCase().startsWith(at[2].toLowerCase())) : [];
  const names = useMemo(() => new RegExp(`(${team.map(p => `@${esc(p.name)}`).sort((a, b) => b.length - a.length).join('|') || '$^'})`, 'gi'), [team]);
  const pick = (p) => { setV(o => `${o.replace(/@([^@\n]{0,30})$/, '')}@${p.name} `); box.current.focus(); };
  const send = async () => { if (!v.trim()) return; setBusy(true); try { const low = v.toLowerCase(); await run(() => api.post(`/board/cards/${c.id}/notes`, { content: v, mentions: others.filter(p => low.includes(`@${p.name.toLowerCase()}`)).map(p => p.id) }), () => play('stage', 2)); setV(''); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  return <section className="card-part"><h4><MessageSquare size={20}/> Notes</h4>
    <div className={`talk ${v.trim() ? 'is-dirty' : ''}`}><textarea ref={box} className="form-textarea" rows={v ? 3 : 1} value={v} onChange={e => setV(e.target.value)} placeholder="Write a note. Type @ to mention someone" aria-label="Write a note"/>
      {hit.length > 0 && <div className="picks at-list" role="group" aria-label="Mention">{hit.map(p => <button type="button" key={p.id} className="pick" onClick={() => pick(p)}><Avatar initials={p.avatar_initials || p.name[0]} size="sm"/> {p.name}</button>)}</div>}
      {v.trim() && <SaveBar label="Post note" busy={busy} onSave={send} onCancel={() => setV('')}/>}</div>
    {c.notes_list.map(n => <div key={n.id} className="task-said"><Avatar initials={n.initials || '?'} size="sm"/><div><b>{n.name}</b> <small>{timeAgo(n.created_at)}</small><p className="selectable">{n.content.split(names).map((s, i) => i % 2 ? <mark key={i}>{s}</mark> : s)}</p>{(admin || n.user_id === me.id) && <button type="button" className="step-edit" onClick={() => run(() => api.delete(`/board/cards/${c.id}/notes/${n.id}`)).catch(() => {})}>Delete</button>}</div></div>)}</section>;
};

export const CardSheet = ({ id, known, onClose }) => {
  const { user } = useAuth(), admin = user.role === 'admin', got = useGet(['/users']), team = useMemo(() => (got?.[0] || []).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), [got]);
  const [c, setC] = useState(null), [open, setOpen] = useState(null), close = useRef(onClose); close.current = onClose;
  const load = useCallback(() => api.get(`/board/cards/${id}`).then(setC).catch(e => { toast.error(e.message); close.current(); }), [id]);
  useEffect(() => { load(); window.addEventListener('fm:tasks', load); return () => window.removeEventListener('fm:tasks', load); }, [load]);
  const run = async (go, after) => { try { const r = await go(); if (r?.id === id) setC(r); tasksChanged(); after?.(r); return true; } catch (e) { toast.error(e.message); load(); throw e; } };
  const save = async (patch, shut = true) => { setC(o => ({ ...o, ...patch })); try { await run(() => api.put(`/board/cards/${id}`, patch)); if (shut) setOpen(null); return true; } catch { return false; } };
  if (!c) return <Modal open onClose={onClose} title="Card"><div className="center-pad"><Spinner/></div></Modal>;
  const flip = (k) => setOpen(open === k ? null : k), flag = FLAGS[c.flag];
  const stage = (s, e) => { const r = e?.currentTarget?.getBoundingClientRect(); if (s === 'done') celebrate(r && r.left + r.width / 2, r && r.top); else play('stage', COLS.findIndex(x => x.key === s)); save({ stage: s }, false); };
  const month = async (word, color) => { try { const r = await api.put('/board/color', { word, color }); tasksChanged(); setOpen(null); toast.success(`${r.changed} ${cap(word)} ${r.changed === 1 ? 'card' : 'cards'} painted`); } catch (e) { toast.error(e.message); } };
  const away = async () => { try { await api.put(`/board/away/${id}`, { away: true }); tasksChanged(); toast.success('Card put away', { label: 'Undo', run: () => api.put(`/board/away/${id}`, { away: false }).then(tasksChanged) }); onClose(); } catch (e) { toast.error(e.message); } };
  const tools = [['color', 'Colour', Palette], ['tags', 'Tags', Tag], ['when', c.due_date ? prettyDay(c.due_date, { day: 'numeric', month: 'short' }) : 'Date', CalendarDays], ['people', 'People', Users]];
  return (
    <Modal open onClose={onClose} title={c.title} size="modal-card">
      <div className="card-sheet" style={cardStyle(c)}>
        <div className={`card-cover ${cardColor(c) ? 'paint' : ''}`}>{flag && <span className="kc-flag" style={{ '--f': flag[2] }}>{flag[0]}</span>}{c.labels.length > 0 && <span className="kc-tags">{c.labels.map(l => <i key={l.n} style={{ '--t': l.c, color: onColor(l.c) }}>{l.n}</i>)}</span>}
          {admin ? <EditField big area rows={1} label="Name of the card" required maxLength={255} value={c.title} onSave={v => save({ title: v })}/> : <h2>{c.title}</h2>}<PrivateTag on={c.is_private}/></div>
        {admin ? <StageBar status={c.stage} onPick={stage}/> : <p className="card-stage">{COLS.find(x => x.key === c.stage).label}</p>}
        <div className="card-tools">{admin && tools.map(([k, l, I]) => <button type="button" key={k} aria-expanded={open === k} onClick={() => flip(k)}><I size={20}/>{l}</button>)}<button type="button" aria-expanded={open === 'flag'} onClick={() => flip('flag')}><Flag size={20}/>{flag ? flag[0] : 'Flag'}</button></div>
        {open === 'color' && <Paint c={c} onSave={color => save({ color })} onMonth={month} onClose={() => setOpen(null)}/>}
        {open === 'tags' && <Tags c={c} known={known} onSave={labels => save({ labels }, false)}/>}
        {open === 'when' && <div className="card-panel"><When confirm value={c.due_date} onChange={d => save({ due_date: d })}/></div>}
        {open === 'people' && <div className="card-panel"><p className="add-hint">They hear about this card and can open this client while it’s running.</p><Who people={team} many value={c.people} onChange={p => save({ people: c.people.includes(p) ? c.people.filter(x => x !== p) : [...c.people, p] }, false)}/></div>}
        {open === 'flag' && <div className="card-panel picks wrap">{Object.entries(FLAGS).map(([k, [l, I, f]]) => <button type="button" key={k} className="pick flag-pick" style={{ '--f': f }} aria-pressed={c.flag === k} onClick={() => save({ flag: c.flag === k ? null : k })}><I size={18}/> {l}</button>)}</div>}
        {c.people.length > 0 && open !== 'people' && <div className="card-people">{c.people.map(x => team.find(p => p.id === x)).filter(Boolean).map(p => <span key={p.id}><Avatar initials={p.avatar_initials || p.name[0]} size="sm"/> {p.name}</span>)}</div>}
        <div className="card-cols"><div><Videos c={c} team={team} admin={admin} me={user} setC={setC} run={run}/><Checks c={c} admin={admin} run={run} setC={setC}/></div>
          <div>{admin ? <section className="card-part"><EditField area label="About this card" rows={3} placeholder="Links, ideas, what the client asked for" value={c.notes} onSave={v => save({ notes: v })}/></section> : c.notes && <section className="card-part"><h4>About this card</h4><p className="selectable task-text">{c.notes}</p></section>}
            <Talk c={c} team={team} admin={admin} me={user} run={run}/></div></div>
        <div className="card-end">{c.url && <a className="btn btn-secondary" href={c.url} target="_blank" rel="noopener noreferrer">Open in Trello <ExternalLink size={15}/></a>}{admin && <button type="button" className="btn btn-secondary" onClick={away}><Archive size={17}/> Put away</button>}</div>
      </div>
    </Modal>
  );
};
