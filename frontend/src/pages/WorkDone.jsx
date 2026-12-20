import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../utils/api';
import { artFor } from '../lib/art';
import { ArrowLeft, ArrowRight, CalendarDays, Chats, Check, ExternalLink, Eye, EyeOff, LayoutGrid, Link2, Lock, MindTree, Rotate, Search, Upload, X } from '../lib/icons';
import { areaColor, areasOf, megabytes, near, onDrive, prettyDate, preview, stacked, tally, thumb, ties, typeOf, workTree } from '../lib/workdone';
import { hush } from '../lib/music';
import { EditField } from '../components/EditField';
import { MindMap, useNarrow } from '../components/MindMap';
import { Notes } from '../components/Notes';
import { Modal, Roll, Spinner, plural, toast } from '../components/ui';

const small = (f) => [typeOf(f)[0], f.shape && `${f.shape} shape`, f.build && `site version ${f.build}`, megabytes(f.size)].filter(Boolean).join(' · ');

// A real picture of the file when Google Drive has one, its symbol when it doesn't
const Pic = ({ f }) => { const [bad, setBad] = useState(false), I = typeOf(f)[1]; return <span className={`wd-pic k-${typeOf(f)[2]}`}><I size={34}/>{!bad && f.is_open !== false && <img src={thumb(f)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/>}</span>; };
const FileTile = ({ f, onClick, on }) => <button className={`wd-file ${f.shown === false ? 'off' : ''}`} aria-pressed={on} onClick={onClick}><Pic f={f}/><span><b>{f.name}</b><small>{small(f)}{f.drafts?.length ? ` · ${plural(f.drafts.length, typeOf(f)[2] === 'docs' ? 'earlier draft' : 'other version')}` : ''}{f.shown === false ? ' · Hidden' : ''}</small></span></button>;

// The file itself, open on the page
const Frame = ({ f }) => {
  const [text, setText] = useState(), words = f.kind === 'text';
  useEffect(() => { if (!words || f.is_open === false) return undefined; let on = true; setText(undefined); api.get(`/work/file/${f.id}/text`).then(r => on && setText(r.text)).catch(() => on && setText(null)); return () => { on = false; }; }, [f.id, words, f.is_open]);
  useEffect(() => { if (!['video', 'audio'].includes(f.kind)) return undefined; hush(true); return () => hush(false); }, [f.id, f.kind]);
  if (f.is_open === false) return <div className="wd-shut"><Lock size={34}/><b>This file isn’t open yet</b><p>It’s on Google Drive, and will show here as soon as it’s shared.</p></div>;
  if (words && text) return <Notes text={text}/>;
  if (words && text === undefined) return <div className="center-pad"><Spinner/></div>;
  return <iframe key={f.id} className={`wd-frame ${f.kind} ${f.shape}`} src={preview(f)} title={f.name} allow="autoplay; fullscreen" allowFullScreen/>;
};

const Sheet = ({ t, topics, client, admin, change, start, onPick, onClose }) => {
  const files = useMemo(() => stacked(admin ? t.files : t.files.filter(f => f.shown !== false), client.name), [t.files, client.name, admin]), seen = files.filter(f => f.shown !== false);
  const [at, setAt] = useState(start || (seen.find(f => f.kind === 'video') || seen[0])?.id), [edit, setEdit] = useState(false), every = files.flatMap(f => [f, ...f.drafts]), f = every.find(x => x.id === at), home = files.find(x => x.id === at || x.drafts.some(d => d.id === at)), i = seen.indexOf(home), links = near(topics, t);
  const [more, setMore] = useState(false), list = admin ? files : seen, few = more ? list : list.slice(0, 12);
  return <Modal open onClose={onClose} title={t.title} size="modal-peek wd-sheet">
    <div className="wd-top" style={{ '--c': areaColor(t.area) }}><span className="wd-area">{t.area}</span><time>{prettyDate(t.day, { day: 'numeric', month: 'long', year: 'numeric' })}</time>{admin && <span className="wd-acts"><button className="btn btn-secondary btn-sm" onClick={() => change(`topic/${t.id}`, { shown: !t.shown })}>{t.shown ? <><EyeOff size={16}/> Hide from client</> : <><Eye size={16}/> Show to client</>}</button><button className="btn btn-secondary btn-sm" aria-expanded={edit} onClick={() => setEdit(!edit)}>Edit words</button></span>}</div>
    {edit && <div className="wd-edit"><EditField label="Name" required value={t.title} onSave={v => change(`topic/${t.id}`, { title: v })}/><EditField area rows={3} label="What it’s about" value={t.note} onSave={v => change(`topic/${t.id}`, { note: v })}/><label className="form-label">Part of<select className="form-select" value={t.area} onChange={e => change(`topic/${t.id}`, { area: e.target.value })}>{[...new Set([...areasOf(topics), 'Strategy', 'Website', 'Search and articles', 'Social and design', 'Videos', 'Ads and tracking', 'Other'])].map(a => <option key={a}>{a}</option>)}</select></label></div>}
    {(t.note || t.points.length > 0) && <section className="wd-said">{t.note && <p>{t.note}</p>}{t.points.length > 0 && <ul>{t.points.map(p => <li key={p}><Check size={17} strokeWidth={3}/>{p}</li>)}</ul>}</section>}
    {f && <section className="wd-open"><div className="wd-bar"><b>{f.name}</b>{home.drafts.length > 0 && <select className="form-select" aria-label="Which version" value={f.id} onChange={e => setAt(e.target.value)}>{[home, ...home.drafts].map((d, n) => <option key={d.id} value={d.id}>{[d.version ? `Version ${d.version}` : d.cut ? '' : n ? 'First version' : 'Newest', d.cut].filter(Boolean).join(', ')}{n === 0 && d.version ? ', newest' : ''}</option>)}</select>}
      {seen.length > 1 && i >= 0 && <span className="wd-step"><button onClick={() => setAt(seen[(i - 1 + seen.length) % seen.length].id)} aria-label="Previous file"><ArrowLeft size={19}/></button><em>{i + 1} of {seen.length}</em><button onClick={() => setAt(seen[(i + 1) % seen.length].id)} aria-label="Next file"><ArrowRight size={19}/></button></span>}</div>
      <Frame f={f}/><div className="wd-under"><a className="btn btn-secondary btn-sm" href={onDrive(f)} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/> Open in Google Drive</a>{admin && <button className="btn btn-secondary btn-sm" onClick={() => change(`file/${f.id}`, { shown: !f.shown })}>{f.shown ? <><EyeOff size={16}/> Hide this file</> : <><Eye size={16}/> Show this file</>}</button>}</div></section>}
    {list.length > 1 && <section><h3>{admin ? 'Every file in this folder' : 'All the files'}</h3><div className="wd-files">{few.map(x => <FileTile key={x.id} f={x} on={x === home} onClick={() => setAt(x.id)}/>)}</div>{few.length < list.length && <button className="btn btn-secondary" onClick={() => setMore(true)}>Show {list.length - few.length} more</button>}</section>}
    {links.length > 0 && <section><h3>Connected to</h3><div className="wd-links">{links.map(x => <button key={x.id} style={{ '--c': areaColor(x.area) }} onClick={() => onPick(x.id)}><Link2 size={17}/>{x.title}</button>)}</div></section>}
  </Modal>;
};

const Timeline = ({ topics, client, open }) => {
  const months = [...new Set(topics.map(t => t.day.slice(0, 7)))];
  return <div className="wd-time">{months.map(m => <section key={m}><h2>{prettyDate(`${m}-01`, { month: 'long', year: 'numeric' })}</h2><ol>{topics.filter(t => t.day.startsWith(m)).map(t => { const files = stacked(t.files.filter(f => f.shown !== false), client.name).sort((a, b) => (typeOf(b)[2] === 'videos') - (typeOf(a)[2] === 'videos')); return (
    <li key={t.id} style={{ '--c': areaColor(t.area) }}><time>{prettyDate(t.day)}</time><article className={`wd-card ${t.shown === false ? 'off' : ''}`}><button className="wd-main" onClick={() => open(t.id)}><span className="wd-area">{t.area}</span>{t.shown === false && <span className="wd-area dim">Hidden</span>}<b>{t.title}</b>{t.note && <p>{t.note}</p>}</button>
      {files.length > 0 && <div className="wd-strip">{files.slice(0, 4).map(f => <button key={f.id} onClick={() => open(t.id, f.id)} aria-label={`Open ${f.name}`} title={f.name}><Pic f={f}/></button>)}{files.length > 4 && <button className="wd-more" onClick={() => open(t.id)} aria-label={`${files.length - 4} more files in ${t.title}`}>+{files.length - 4}</button>}</div>}</article></li>); })}</ol></section>)}</div>;
};

const FILTERS = [['topics', 'Pieces of work', '#FFC400'], ['docs', 'Documents', '#37C5FF'], ['videos', 'Videos', '#F76DB3'], ['designs', 'Designs', '#2BD17E']];
const Gallery = ({ topics, client, only, open }) => {
  const [n, setN] = useState(24), seen = new Set(), all = topics.flatMap(t => stacked(t.files.filter(f => f.shown !== false), client.name).map(f => ({ ...f, t }))).filter(f => (only === 'topics' || typeOf(f)[2] === only) && !seen.has(f.title) && seen.add(f.title));
  useEffect(() => setN(24), [only]);
  return !all.length ? <div className="card"><p>No files here.</p></div> : <><div className="wd-files big">{all.slice(0, n).map(f => <div key={f.id} className="wd-cell"><FileTile f={f} onClick={() => open(f.t.id, f.id)}/><button className="wd-from" style={{ '--c': areaColor(f.t.area) }} onClick={() => open(f.t.id)}>{f.t.title}</button></div>)}</div>{all.length > n && <button className="btn btn-secondary wd-next" onClick={() => setN(n + 24)}>Show more</button>}</>;
};

// Admin only: who sees it, and where it comes from
const Desk = ({ client, topics, put, post, busy }) => {
  const [logins, setLogins] = useState([]), [link, setLink] = useState(null), shut = topics.flatMap(t => t.shown ? t.files.filter(f => f.shown && f.is_open === false) : []).length, wait = topics.filter(t => !t.shown).length;
  useEffect(() => { api.get('/users').then(u => setLogins(u.filter(x => x.role === 'client' && x.is_active !== false))).catch(() => {}); }, []);
  const file = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let j; try { j = JSON.parse(await f.text()); } catch { /* not a list */ } if (j?.filmelo !== 'work-done') return toast.error('That file is not a Work done list'); post('list', { topics: j.topics }); };
  return <section className={`wd-desk card ${client.work_on ? 'on' : ''}`}>
    <div className="wd-who"><b>{client.work_on ? <><Eye size={21}/> {client.login || 'The client'} can see this</> : <><EyeOff size={21}/> Only admins can see this</>}</b><label>Client login<select className="form-select" value={client.user_id || ''} onChange={e => put('', { user_id: e.target.value || null })}><option value="">Nobody yet</option>{logins.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}</select></label>
      <button className={`btn ${client.work_on ? 'btn-secondary' : 'btn-primary'}`} disabled={busy || !client.user_id || !topics.length} onClick={() => put('', { on: !client.work_on })}>{client.work_on ? 'Stop showing it' : `Show it to ${client.login?.split(' ')[0] || 'the client'}`}</button></div>
    {shut > 0 && <p className="wd-warn"><Lock size={18}/> {plural(shut, 'file is', 'files are')} still private on Google Drive, so {shut === 1 ? 'it' : 'they'} can’t open here yet. Share {shut === 1 ? 'it' : 'them'} with “Anyone with the link”, then press Check Google Drive.</p>}
    {wait > 0 && topics.length > 0 && <p className="quiet">{plural(wait, 'piece is', 'pieces are')} hidden from the client. Open one to show it.</p>}
    <div className="wd-tools"><button className="btn btn-secondary btn-sm" disabled={busy || !topics.length} onClick={() => post('refresh', {})}>{busy ? <Spinner/> : <Rotate size={16}/>} Check Google Drive</button><button className="btn btn-secondary btn-sm" aria-expanded={link !== null} onClick={() => setLink(link === null ? '' : null)}><Link2 size={16}/> Add a Drive folder</button><label className="btn btn-secondary btn-sm"><Upload size={16}/> Add a prepared list<input type="file" accept=".json,application/json" className="sr-only" onChange={file}/></label></div>
    {link !== null && <form className="wd-link" onSubmit={async e => { e.preventDefault(); if (await post('folder', { link })) setLink(null); }}><input className="form-input" autoFocus value={link} onChange={e => setLink(e.target.value)} placeholder="Paste the folder’s link" aria-label="Google Drive folder link"/><button className="btn btn-primary" disabled={busy || !link.trim()}>{busy ? <Spinner/> : 'Add'}</button></form>}
  </section>;
};

export const WorkDone = ({ data, admin, put, post, busy }) => {
  const { client } = data, narrow = useNarrow(), [params, setParams] = useSearchParams(), [only, setOnly] = useState('topics'), [q, setQ] = useState(''), [file, setFile] = useState(null);
  const view = params.get('view') || 'map', at = params.get('item'), find = q.trim().toLowerCase(), count = useMemo(() => tally(data.topics.filter(t => t.shown !== false), client.name), [data.topics, client.name]);
  const topics = useMemo(() => data.topics.filter(t => !find || [t.title, t.note, t.area, ...t.points, ...t.files.map(f => f.title)].join(' ').toLowerCase().includes(find)), [data.topics, find]);
  const set = (o) => setParams(p => { const n = new URLSearchParams(p); Object.entries(o).forEach(([k, v]) => v ? n.set(k, v) : n.delete(k)); return n; }, { replace: true, preventScrollReset: true });
  const open = (id, f) => { setFile(f || null); set({ item: id }); }, root = useMemo(() => workTree(client, topics, artFor({ name: client.name, industry: '' }), id => open(id)), [client.id, client.name, topics]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = useMemo(() => Object.fromEntries(root.kids.flatMap((k, i) => narrow && i && !find ? [] : [[k.id, true], [`${k.id}+`, true]])), [root, narrow, find]), lines = useMemo(() => ties(topics), [topics]), t = data.topics.find(x => x.id === at), first = data.topics[0]?.day;
  const pick = (k) => { setOnly(k); if (k === 'topics') { if (view === 'files') set({ view: 'map' }); } else set({ view: 'files' }); };
  return <div className="wd">
    <header className="wd-head"><div>{admin && <h1>Work done</h1>}<p>{first ? <>Everything made for {client.name} since {prettyDate(first, { day: 'numeric', month: 'long' })}.</> : <>Everything made for {client.name}.</>}</p></div></header>
    {admin && <Desk client={client} topics={data.topics} put={put} post={post} busy={busy}/>}
    {!data.topics.length ? <div className="card"><p>{admin ? 'Nothing here yet. Add a Google Drive folder, or a prepared list.' : 'Everything we make for you will be collected here.'}</p></div> : <>
      <div className="wd-stats" role="group" aria-label="What to show">{FILTERS.map(([k, label, c]) => <button key={k} style={{ '--k': c }} aria-pressed={only === k && (k === 'topics' ? view !== 'files' : view === 'files')} onClick={() => pick(k)}><b><Roll value={count[k]}/></b><span>{label}</span>{k === 'docs' && count.drafts > 0 && <small>and {plural(count.drafts, 'earlier draft')}</small>}</button>)}</div>
      <div className="wd-ways"><div className="wd-views" role="group" aria-label="How to look at it">{[['map', 'Map', MindTree], ['time', 'Timeline', CalendarDays], ['files', 'Files', LayoutGrid]].map(([k, label, I]) => <button key={k} aria-pressed={view === k} onClick={() => { if (k !== 'files') setOnly('topics'); set({ view: k }); }}><I size={20}/>{label}</button>)}</div><label className="wd-find"><Search size={18}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find anything" aria-label="Find in work done"/>{q && <button onClick={() => setQ('')} aria-label="Clear"><X size={17}/></button>}</label></div>
      {!topics.length ? <div className="card"><p>Nothing matches “{q.trim()}”.</p></div> : view === 'time' ? <Timeline topics={topics} client={client} open={open}/> : view === 'files' ? <Gallery topics={topics} client={client} only={only} open={open}/>
        : <div className="wd-map"><p className="wd-tip"><Chats size={19}/> Tap any piece to see what it was about and open its files.{!narrow && ' Dashed lines show what grew out of what.'}</p><MindMap key={`${narrow}${find}`} boxed root={root} start={start} ties={lines} label={`Map of the work done for ${client.name}`}/></div>}</>}
    {t && <Sheet key={`${t.id}${file || ''}`} t={t} topics={data.topics} client={client} admin={admin} start={file} change={put} onPick={open} onClose={() => set({ item: null })}/>}
  </div>;
};

const Loading = () => <div className="center-pad"><Spinner size="spinner-lg"/></div>;
export const ClientWorkDone = () => {
  const [data, setData] = useState(() => api.peek('/work/mine')), [error, setError] = useState('');
  useEffect(() => { api.get('/work/mine').then(setData).catch(e => setError(e.message)); }, []);
  if (error) return <div className="card"><p>{error}</p></div>; if (!data) return <Loading/>;
  if (!data.client) return <div className="wd"><header className="wd-head"><div><p>Everything we make for you will be collected here.</p></div></header></div>;
  return <WorkDone data={data}/>;
};
export const AdminWorkDone = () => {
  const { id } = useParams(), [data, setData] = useState(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { setData(null); api.get(`/work/${id}`).then(setData).catch(e => setError(e.message)); }, [id]);
  const run = async (f) => { setBusy(true); try { const d = await f(); setData(d); return d; } catch (e) { toast.error(e.message); return false; } finally { setBusy(false); } };
  const put = (path, body) => run(() => api.put(`/work/${id}${path ? `/${path}` : ''}`, body)).then(d => { if (d) toast.success('Saved'); return d ? undefined : false; });
  const post = (path, body) => run(() => api.post(`/work/${id}/${path}`, body)).then(d => { if (d?.added) toast.success(d.added.topics || d.added.files ? `Added ${plural(d.added.topics, 'piece')} of work and ${plural(d.added.files, 'file')}` : 'Up to date'); return d; });
  if (error) return <div className="card"><p>{error}</p></div>; if (!data) return <Loading/>;
  return <><Link to={data.client.brand_id ? `/admin/brands/${data.client.brand_id}` : '/admin/clients'} className="wd-back"><ArrowLeft size={18}/> {data.client.name}</Link><WorkDone data={data} admin put={put} post={post} busy={busy}/></>;
};
