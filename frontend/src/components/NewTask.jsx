import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ChevronDown, Flame } from '../lib/icons';
import { api } from '../utils/api';
import { useGet } from '../lib/useGet';
import { play } from '../lib/sound';
import { WEEK } from '../lib/posting';
import { clock } from '../lib/shoots';
import { TimePick } from './TimePick';
import { tasksChanged, toDate, today } from '../lib/tasks';
import { BrandFace } from './BrandFace';
import { ForWhom, When, Who } from './TaskPicks';
import { Modal, Spinner, fmtCurrency, toast } from './ui';

// What, who, when, for whom. Anything else is one tap further away.
const NewTask = ({ onClose, start, top }) => {
  const got = useGet(['/projects', '/users', '/brands']);
  const [t, setT] = useState({ title: '', assigned_to: null, due_date: null, project_id: null, description: '', priority: 'medium', monetary_value: null, kind: 'video', ...start }), [more, setMore] = useState(false), [busy, setBusy] = useState(false);
  const set = (k) => (v) => setT(o => ({ ...o, [k]: v }));
  if (!got) return <Modal open onClose={onClose} title="New task"><div className="center-pad"><Spinner/></div></Modal>;
  const [projects, users, brands] = got, people = users.filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), who = people.find(p => p.id === t.assigned_to), rate = Number(who?.flat_rate) || '', pay = t.monetary_value ?? rate, home = t.assigned_to || t.project_id;
  const save = async (e) => {
    e.preventDefault(); if (!t.title.trim() || !home || busy) return; setBusy(true);
    try { await api.post('/tasks', { ...t, title: t.title.trim(), monetary_value: pay === '' ? null : pay }); tasksChanged(); play('stage', 2); toast.success(who ? `${who.name.split(' ')[0]} has it now` : 'It’s on the board'); onClose(); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="New task" size="modal-task">
      {top}<form className="task-new" onSubmit={save}>
        <input className="task-title-input" autoFocus value={t.title} onChange={e => set('title')(e.target.value)} placeholder="What needs doing?" aria-label="What needs doing?" maxLength={255} enterKeyHint="done"/>
        <section><h4>Who</h4><Who people={people} value={t.assigned_to} onChange={set('assigned_to')}/></section>
        {rate !== '' && <section className="rate-line"><label><h4>Pay</h4><input className="form-input" type="number" min="0" inputMode="decimal" value={pay} onChange={e => set('monetary_value')(e.target.value)}/></label><small>{String(pay) === String(rate) ? `${who.name.split(' ')[0]}’s flat rate. Change it for this task if you like.` : <>Only for this task. <button type="button" onClick={() => set('monetary_value')(null)}>Back to {fmtCurrency(rate)}</button></>}</small></section>}
        <section><h4>When</h4><When value={t.due_date} onChange={set('due_date')}/></section>
        {projects.some(p => p.client_id) && <section><h4>For</h4><ForWhom projects={projects} brands={brands} value={t.project_id} onChange={set('project_id')}/>{t.project_id && <div className="picks" role="group" aria-label="What it is">{[['video', 'Video'], ['static', 'Static post']].map(([k, l]) => <button type="button" key={k} className="pick" aria-pressed={t.kind === k} onClick={() => set('kind')(k)}>{l}</button>)}</div>}</section>}
        <button type="button" className="task-more" aria-expanded={more} onClick={() => setMore(!more)}>More <ChevronDown size={17}/></button>
        {more && <section className="task-extra">
          <button type="button" className="pick" aria-pressed={t.priority === 'urgent'} onClick={() => set('priority')(t.priority === 'urgent' ? 'medium' : 'urgent')}><Flame size={18}/> Urgent</button>
          <label>Details<textarea className="form-textarea" rows={3} value={t.description} onChange={e => set('description')(e.target.value)} placeholder="Links, notes, anything that helps"/></label>
          {rate === '' && <label>Pay for this task<input className="form-input" type="number" min="0" inputMode="decimal" value={pay} onChange={e => set('monetary_value')(e.target.value)} placeholder="0"/></label>}</section>}
        {!home && t.title.trim() && <p className="add-hint">Choose a person or a brand, so it has a place to live.</p>}
        <div className="task-end"><button type="button" className="btn btn-secondary btn-lg" onClick={onClose}>Cancel</button><button className="btn btn-primary btn-lg task-save" disabled={!t.title.trim() || !home || busy}>{busy ? <Spinner/> : who ? `Give to ${who.name.split(' ')[0]}` : 'Put it on the board'}</button></div>
      </form>
    </Modal>
  );
};

// A brand's month: its name, and the videos and static posts in it. They land on the board, free to take.
const monthName = (n) => { const [y, m] = today().split('-').map(Number); return new Date(y, m - 1 + n, 1).toLocaleDateString('en-GB', { month: 'long' }); };
const lines = (s) => s.split('\n').map(x => x.replace(/^\s*(\d+[.)]|[-•*])\s+/, '').trim()).filter(Boolean);
const NewProject = ({ onClose, start, top }) => {
  const got = useGet(['/brands']), [client, setClient] = useState(start?.client_id || null), [title, setTitle] = useState(`Project ${monthName(0)}`), [videos, setVideos] = useState(''), [statics, setStatics] = useState(''), [due, setDue] = useState(null), [busy, setBusy] = useState(false);
  if (!got) return <Modal open onClose={onClose} title="New project"><div className="center-pad"><Spinner/></div></Modal>;
  const brands = got[0].filter(b => b.client_id && (b.active || b.client_id === client)), one = brands.find(b => b.client_id === client), nv = lines(videos).length, ns = lines(statics).length;
  const save = async (e) => {
    e.preventDefault(); if (!client || !title.trim() || busy) return; setBusy(true);
    try { await api.post('/projects', { title: title.trim(), client_id: client, due_date: due, videos: lines(videos), statics: lines(statics) }); tasksChanged(); play('stage', 2); toast.success(`${title.trim()} is on the board for ${one.name}`); onClose(); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return <Modal open onClose={onClose} title="New project" size="modal-task">{top}<form className="task-new" onSubmit={save}>
    <section><h4>Which brand?</h4><div className="picks wrap" role="group" aria-label="Brand">{brands.map(b => <button type="button" key={b.id} className="pick pick-brand" aria-pressed={client === b.client_id} onClick={() => setClient(b.client_id)}><BrandFace brand={b} size={32}/>{b.name}</button>)}</div></section>
    <section><h4>Which month?</h4><div className="picks" role="group" aria-label="Month">{[0, 1, 2].map(n => `Project ${monthName(n)}`).map(x => <button type="button" key={x} className="pick" aria-pressed={title === x} onClick={() => setTitle(x)}>{x.slice(8)}</button>)}</div><input className="form-input" value={title} maxLength={255} onChange={e => setTitle(e.target.value)} aria-label="Name of the project"/></section>
    <section><h4>Videos{nv > 0 && <b className="n">{nv}</b>}</h4><textarea className="form-textarea" rows={4} value={videos} onChange={e => setVideos(e.target.value)} placeholder={'One on each line\nWinter menu reel\nCustomer review'} aria-label="Videos, one on each line"/></section>
    <section><h4>Static posts{ns > 0 && <b className="n">{ns}</b>}</h4><textarea className="form-textarea" rows={3} value={statics} onChange={e => setStatics(e.target.value)} placeholder={'One on each line\nBuffet timings'} aria-label="Static posts, one on each line"/></section>
    <section><h4>Finish by</h4><When value={due} onChange={setDue}/></section>
    <div className="task-end"><button type="button" className="btn btn-secondary btn-lg" onClick={onClose}>Cancel</button><button className="btn btn-primary btn-lg task-save" disabled={!client || !title.trim() || busy}>{busy ? <Spinner/> : 'Add project'}</button></div></form></Modal>;
};

// A shooting day: which brand, when, and what gets filmed. The videos land on that brand's board for the month.
const NewShoot = ({ onClose, start, top }) => {
  const go = useNavigate(), got = useGet(['/brands', '/users', '/projects']), [client, setClient] = useState(start?.client_id || null), [title, setTitle] = useState(''), [day, setDay] = useState(start?.day || null), [time, setTime] = useState(''), [place, setPlace] = useState(''), [who, setWho] = useState([]), [videos, setVideos] = useState(''), [to, setTo] = useState(undefined), [busy, setBusy] = useState(false);
  if (!got) return <Modal open onClose={onClose} title="New shoot"><div className="center-pad"><Spinner/></div></Modal>;
  const brands = got[0].filter(b => b.client_id && (b.active || b.client_id === client)), one = brands.find(b => b.client_id === client), team = got[1].filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), n = lines(videos).length;
  const month = day && toDate(day).toLocaleDateString('en-GB', { month: 'long' }).toLowerCase(), projects = got[2].filter(p => p.client_id === client && (p.status === 'active' || p.title.toLowerCase().includes(month || '-'))).slice(0, 8), home = projects.find(p => month && p.title.toLowerCase().includes(month))?.id || null, chosen = to === undefined ? home : to;
  const save = async (e) => {
    e.preventDefault(); if (!client || !day || busy) return; setBusy(true);
    try { const s = await api.post('/shoots', { client_id: client, title: title.trim() || null, day, start_time: time || null, place: place.trim() || null, people: who, videos: lines(videos), project_id: chosen }); tasksChanged(); play('stage', 2); toast.success(`${s.title} is on the calendar`); onClose(); go(`/admin/shoots?shoot=${s.id}`); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return <Modal open onClose={onClose} title="New shoot" size="modal-task">{top}<form className="task-new" onSubmit={save}>
    <section><h4>Which brand?</h4><div className="picks wrap" role="group" aria-label="Brand">{brands.map(b => <button type="button" key={b.id} className="pick pick-brand" aria-pressed={client === b.client_id} onClick={() => { setClient(b.client_id); setTo(undefined); }}><BrandFace brand={b} size={32}/>{b.name}</button>)}</div></section>
    <section><h4>Which day?</h4><When value={day} onChange={d => { setDay(d); setTo(undefined); }}/></section>
    <section><h4>Videos to shoot{n > 0 && <b className="n">{n}</b>}</h4><textarea className="form-textarea" rows={4} value={videos} onChange={e => setVideos(e.target.value)} placeholder={'One on each line\nMocha cappuccino\nIntroduction video'} aria-label="Videos to shoot, one on each line"/>
      {one && n > 0 && <><p className="add-hint">Which project are they for?</p><div className="picks wrap" role="group" aria-label="Project">{projects.map(p => <button type="button" key={p.id} className="pick" aria-pressed={chosen === p.id} onClick={() => setTo(p.id)}>{p.title}</button>)}<button type="button" className="pick" aria-pressed={!chosen} onClick={() => setTo(null)}>Choose later</button></div></>}</section>
    <section><h4>Who shoots?</h4><Who people={team} many value={who} onChange={p => setWho(l => l.includes(p) ? l.filter(x => x !== p) : [...l, p])}/></section>
    <section><h4>What time?{time && <b className="n">{clock(time)}</b>}</h4><TimePick value={time} onChange={setTime}/></section>
    <section className="two-in one"><label>Where<input className="form-input" value={place} maxLength={200} onChange={e => setPlace(e.target.value)} placeholder="At the restaurant"/></label></section>
    <section><h4>Name</h4><input className="form-input" value={title} maxLength={200} onChange={e => setTitle(e.target.value)} placeholder={one ? `Shooting of ${one.name}` : 'Shooting of…'} aria-label="Name of the shoot"/></section>
    <div className="task-end"><button type="button" className="btn btn-secondary btn-lg" onClick={onClose}>Cancel</button><button className="btn btn-primary btn-lg task-save" disabled={!client || !day || busy}>{busy ? <Spinner/> : 'Add shoot'}</button></div></form></Modal>;
};

const PAINTS = ['#C2410C', '#D9A400', '#2F9E5B', '#0D4F55', '#3C7DD9', '#7B6CF6', '#E0457B', '#3A4254'];
const NewBrand = ({ onClose, top }) => {
  const { user } = useAuth(), go = useNavigate(), [b, setB] = useState({ company_name: '', industry: '', color: PAINTS[0], is_hidden: false }), [days, setDays] = useState([2, 5]), [busy, setBusy] = useState(false), set = (k, v) => setB(o => ({ ...o, [k]: v }));
  const save = async (e) => {
    e.preventDefault(); if (!b.company_name.trim() || busy) return; setBusy(true);
    try {
      const c = await api.post('/clients', { ...b, company_name: b.company_name.trim() }), made = (await api.get('/brands')).find(x => x.client_id === c.id);
      if (made) await api.put(`/brands/${made.id}`, { posting_days: days });
      tasksChanged(); play('stage', 3); toast.success(`${c.company_name} is a brand now`); onClose(); if (made) go(`/admin/brands/${made.id}`);
    } catch (err) { toast.error(err.message); setBusy(false); }
  };
  return <Modal open onClose={onClose} title="New brand" size="modal-task">{top}<form className="task-new" onSubmit={save}>
    <input className="task-title-input" autoFocus value={b.company_name} maxLength={200} onChange={e => set('company_name', e.target.value)} placeholder="What’s the brand called?" aria-label="What’s the brand called?"/>
    <section><h4>What kind of business</h4><input className="form-input" value={b.industry} maxLength={100} onChange={e => set('industry', e.target.value)} placeholder="Restaurant" aria-label="What kind of business"/></section>
    <section><h4>Colour</h4><div className="picks paints" role="group" aria-label="Colour">{PAINTS.map((c, i) => <button type="button" key={c} aria-label={`Colour ${i + 1}`} aria-pressed={b.color === c} style={{ background: c }} onClick={() => set('color', c)}/>)}</div></section>
    <section><h4>Posting days</h4><div className="days-pick">{[1, 2, 3, 4, 5, 6, 0].map(d => <button type="button" key={d} aria-pressed={days.includes(d)} aria-label={WEEK[d]} onClick={() => setDays(l => l.includes(d) ? l.filter(x => x !== d) : [...l, d])}>{WEEK[d].slice(0, 2)}</button>)}</div></section>
    {user.is_super && <button type="button" className="pick" aria-pressed={b.is_hidden} onClick={() => set('is_hidden', !b.is_hidden)}>Private, only I can see it</button>}
    <div className="task-end"><button type="button" className="btn btn-secondary btn-lg" onClick={onClose}>Cancel</button><button className="btn btn-primary btn-lg task-save" disabled={!b.company_name.trim() || busy}>{busy ? <Spinner/> : 'Add brand'}</button></div></form></Modal>;
};

// One plus for everything that can be made
export const NewThing = ({ onClose, start }) => {
  const { kind: first, ...rest } = start && !['video', 'static'].includes(start.kind) ? start : { kind: 'task', ...start }, [kind, setKind] = useState(['project', 'shoot', 'brand'].includes(first) ? first : 'task'), Form = { task: NewTask, project: NewProject, shoot: NewShoot, brand: NewBrand }[kind];
  const top = <div className="pick-one new-what" role="group" aria-label="What do you want to add?">{[['task', 'Task'], ['project', 'Project'], ['shoot', 'Shoot'], ['brand', 'Brand']].map(([k, l]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>;
  return <Form key={kind} onClose={onClose} start={kind === 'task' && ['video', 'static'].includes(start?.kind) ? start : rest} top={top}/>;
};
