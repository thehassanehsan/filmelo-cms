import { useState } from 'react';
import { api } from '../utils/api';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { prettyDay, tasksChanged, today } from '../lib/tasks';
import { ArrowRight, Check, Instagram } from '../lib/icons';
import { Spinner, toast } from './ui';

// One video and the post it went out as. Linking them here ticks it on its card, on the calendar and under Posted.
export const linkPost = async (task, to) => { const r = await api.put(`/tasks/${task}/post`, to); tasksChanged(); return r; };
const full = (d) => prettyDay(d, { weekday: 'short', day: 'numeric', month: 'short' });
const words = (s) => String(s || '').toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
const alike = (title, text) => { const t = new Set(words(text)); return words(title).filter(w => t.has(w)).length; };
const line = (c) => String(c || '').split('\n').map(x => x.trim()).find(Boolean) || 'No caption';
const Pic = ({ src }) => { const [bad, setBad] = useState(false); return <i className="pl-pic">{src && !bad ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/> : <Instagram size={22}/>}</i>; };

// From a task: which post was it?
export const PickPost = ({ t, brand, onDone }) => {
  const got = useGet([`/posts/free?brand=${brand}`]), [n, setN] = useState(5), [day, setDay] = useState(''), [busy, setBusy] = useState(false);
  const go = async (to) => { setBusy(true); try { onDone(await linkPost(t.id, to)); toast.success('Linked. It shows as posted on its card, the calendar and Posted.'); } catch (e) { toast.error(e.message); setBusy(false); } };
  if (!got) return <div className="center-pad"><Spinner/></div>;
  const list = got[0].map((p, i) => [p, alike(t.title, `${p.alias || ''} ${p.caption}`), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
  return <div className="post-pick">{list.length > 0 && <ul>{list.slice(0, n).map(([p, hit]) => <li key={p.id}><button type="button" disabled={busy} onClick={() => go({ post_id: p.id })}><Pic src={p.picture}/><span><b>{full(p.day)}{hit > 0 && <em>Looks like it</em>}</b><small>{p.alias || line(p.caption)}</small></span></button></li>)}</ul>}
    {list.length > n && <button type="button" className="few-more" onClick={() => setN(n + 15)}>Show older posts</button>}
    <form onSubmit={e => { e.preventDefault(); if (day) go({ date: day }); }}><label htmlFor="went-out">{list.length ? 'Not in the list? Pick the day it went out' : 'Pick the day it went out'}</label><div className="link-in"><input id="went-out" className="form-input" type="date" max={today()} value={day} onChange={e => setDay(e.target.value)}/>{day && <button className="btn btn-primary" disabled={busy}>Save</button>}</div></form></div>;
};

// From a post or a day: which video was it? Finished ones first; the rest are one press away.
export const PickVideo = ({ brand, to, hint = '', onDone }) => {
  const got = useGet([`/tasks/made?brand=${brand}`]), [all, setAll] = useState(false), [busy, setBusy] = useState(false);
  if (!got) return <div className="center-pad"><Spinner/></div>;
  const made = got[0].filter(t => t.status === 'done'), open = got[0].filter(t => t.status !== 'done'), rank = (l) => l.map((t, i) => [t, alike(t.title, hint), i]).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
  const go = async (t) => { setBusy(true); try { await linkPost(t.id, to); toast.success(`Linked to ${t.title}`); onDone?.(t); } catch (e) { toast.error(e.message); setBusy(false); } };
  const pick = ([t, hit]) => <button type="button" key={t.id} className={`pick two-line ${hit ? 'hit' : ''}`} disabled={busy} onClick={() => go(t)}><span><b>{t.title}</b><small>{hit ? 'Looks like it' : t.project_title}</small></span></button>;
  return <div className="video-pick">{made.length > 0 ? <div className="picks wrap" role="group" aria-label="Pick the video">{rank(made).slice(0, all ? 99 : 12).map(pick)}</div> : <p className="quiet">No completed videos are waiting to be linked.</p>}
    {!all && (open.length > 0 || made.length > 12) && <button type="button" className="few-more" onClick={() => setAll(true)}>{open.length ? 'It isn’t marked completed yet' : 'Show all'}</button>}
    {all && open.length > 0 && <><p className="quiet">Linking one of these also marks it completed.</p><div className="picks wrap" role="group" aria-label="Videos not completed yet">{rank(open).map(pick)}</div></>}</div>;
};

// A linked video, named, with a way to its card
export const VideoChip = ({ v, own }) => { const { setTaskId } = useWorkspace(); return own ? <button type="button" className="video-chip" onClick={() => setTaskId(v.id)}><Check size={16} strokeWidth={3}/><b>{v.title}</b><ArrowRight size={16}/></button> : <span className="video-chip"><Check size={16} strokeWidth={3}/><b>{v.title}</b></span>; };
