import { useState } from 'react';
import { ArrowRight, Check, ChevronLeft, ChevronRight, Pencil } from '../lib/icons';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { prettyDay, tasksChanged, toDate, today } from '../lib/tasks';
import { onColor } from '../lib/color';
import { useGet } from '../lib/useGet';
import { BrandFace } from './BrandFace';
import { SaveBar } from './EditField';
import { linkPost } from './PostLink';
import { PostSheet, postName } from './PostLine';
import { Spinner, toast } from './ui';

const N = 4, video = (p) => /reel|video/i.test(p.type) || p.id.startsWith('tick-'), first = (p) => postName(p, p.id.startsWith('tick-') ? 'Marked as posted' : 'No caption');
// Give a post your own name, or pick the video it was, which links the two
const Naming = ({ p, made, onDone }) => {
  const [v, setV] = useState(p.alias || ''), [busy, setBusy] = useState(false);
  const save = async (alias, t) => { setBusy(true); try { if (t) await linkPost(t.id, p.id.startsWith('tick-') ? { date: p.day } : { post_id: p.id }); else { await api.put(`/posts/${p.id}`, { alias }); tasksChanged(); } onDone(); } catch (e) { toast.error(e.message); setBusy(false); } };
  return <div className="naming"><input className="form-input" autoFocus value={v} maxLength={120} placeholder="Name this post" aria-label="Your name for this post" onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); save(v); } if (e.key === 'Escape') onDone(); }}/>
    {made.length > 0 && <div className="picks wrap" role="group" aria-label="Or pick the video it was">{made.map(t => <button type="button" key={t.id} className="pick" disabled={busy} onClick={() => save(t.title, t)}>{t.title}</button>)}</div>}
    <SaveBar label="Save name" busy={busy} onSave={() => save(v)} onCancel={onDone}/></div>;
};
const Brand = ({ b, list, onOpen, onAll, admin, made }) => {
  const [more, setMore] = useState(false), [naming, setNaming] = useState(null), free = made.filter(t => !t.on), vids = list.filter(video), rest = list.length - vids.length, show = vids.length ? vids : list;
  return <section className="gone-brand" aria-label={b.name} style={{ '--b': b.color || '#3A4254', '--on-b': onColor(b.color || '#3A4254') }}><header><BrandFace brand={b} size={48}/><span><h3>{b.name}</h3><small>{vids.length} {vids.length === 1 ? 'video' : 'videos'}{rest > 0 && `, ${rest} other ${rest === 1 ? 'post' : 'posts'}`}</small></span><button onClick={onAll} aria-label={`Everything ${b.name} posted`}><ArrowRight size={20}/></button></header>
    <ul>{(more ? show : show.slice(0, N)).map(p => <li key={p.id} className={naming === p.id ? 'on' : ''}><button disabled={p.id.startsWith('tick-') && !(admin && p.task_id)} onClick={() => onOpen(p)}><time dateTime={p.day}>{prettyDay(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}</time><span className={p.alias ? 'named' : ''}>{first(p)}{p.task_id && <Check size={16} strokeWidth={3.2} role="img" aria-hidden={false} aria-label="linked to its video"/>}</span></button>{admin && naming !== p.id && !p.task_id && <button className="name-it" onClick={() => setNaming(p.id)} aria-label={`Name the post of ${prettyDay(p.day)}, ${b.name}`} title="Give it your own name"><Pencil size={17}/></button>}{naming === p.id && <Naming p={p} made={free} onDone={() => setNaming(null)}/>}</li>)}</ul>
    {show.length > N && <button className="few-more" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show ${show.length - N} more`}</button>}</section>;
};
export const madeBy = (m) => [...(m?.list || []), ...(m?.statics || [])].filter(t => t.status === 'done');
export const PostedLists = ({ brands, onBrand }) => {
  const [month, setMonth] = useState(''), [open, setOpen] = useState(null), { setTaskId } = useWorkspace(), { user } = useAuth(), admin = user.role === 'admin', got = useGet([`/posts${month ? `?month=${month}` : ''}`, '/brands/progress']);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const d = got[0], at = d.months.findIndex(m => m.month === d.month), older = d.months[at + 1], newer = d.months[at - 1], posts = [...d.posts, ...(d.ticked || [])].sort((a, b) => b.day.localeCompare(a.day)), of = (b) => posts.filter(p => p.brand_id === b.id);
  const list = brands.filter(b => of(b).length).sort((a, b) => a.name.localeCompare(b.name)), none = brands.filter(b => b.active && !of(b).length);
  if (!d.month) return <div className="card"><p>Nothing has gone out yet. Posts appear here by themselves once they are on Instagram.</p></div>;
  return <div className="gone"><div className="wk-top"><h2>{toDate(`${d.month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><div className="week-go"><button disabled={!older} onClick={() => setMonth(older.month)} aria-label="Earlier month"><ChevronLeft size={20}/></button><button disabled={!newer} onClick={() => setMonth(newer.month)} aria-label="Later month"><ChevronRight size={20}/></button></div></div>
    <div className="gone-brands">{list.map(b => <Brand key={b.id + d.month} b={b} list={of(b)} onOpen={p => p.id.startsWith('tick-') ? setTaskId(p.task_id) : setOpen(p)} onAll={() => onBrand(b.id)} admin={admin} made={d.month === today().slice(0, 7) ? madeBy(got[1].find(m => m.brand_id === b.id)) : []}/>)}</div>
    {none.length > 0 && <p className="flow-none"><b>Nothing posted this month:</b> {none.map(b => b.name).join(', ')}</p>}
    {open && <PostSheet p={open} brand={brands.find(b => b.id === open.brand_id)} onClose={() => setOpen(null)}/>}</div>;
};
