import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { play } from '../lib/sound';
import { prettyDay, tasksChanged, toDate } from '../lib/tasks';
import { Check, ChevronLeft, ChevronRight, Image, Instagram, Plus } from '../lib/icons';
import { postName } from './PostLine';
import { plural, toast } from './ui';

const Pic = ({ src }) => { const [bad, setBad] = useState(false); return src && !bad ? <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/> : <Image size={44}/>; };
// Designs this brand has on Instagram, month by month. Tap the ones Filmelo made and they join the list as Posted.
export const PostedStatics = ({ b }) => {
  const [list, setList] = useState(null), [month, setMonth] = useState(null), [busy, setBusy] = useState(null);
  useEffect(() => { let on = true; const get = () => api.get(`/posts/statics?brand=${b.id}`).then(l => on && setList(l)).catch(e => on && toast.error(e.message)); get(); addEventListener('fm:tasks', get); return () => { on = false; removeEventListener('fm:tasks', get); }; }, [b.id]);
  if (!list) return null;
  if (!list.length) return b.linked ? <p className="quiet">No static posts on Instagram yet. They show up here once ORION reads them.</p> : null;
  const months = [...new Set(list.map(p => p.day.slice(0, 7)))], at = Math.max(0, months.indexOf(month)), now = months[at], here = list.filter(p => p.day.startsWith(now)), ours = here.filter(p => p.task_id), rest = here.filter(p => !p.task_id), all = list.filter(p => p.task_id).length;
  const put = async (posts, on) => { setBusy(posts.length > 1 ? 'all' : posts[0].id); try { setList(await api.post('/posts/statics', { brand: b.id, ids: posts.map(p => p.id), on })); play('stage', on ? 6 : 0); tasksChanged(); toast.success(on ? `${plural(posts.length, 'static post')} added as posted` : 'Taken off the list'); } catch (e) { toast.error(e.message); } finally { setBusy(null); } };
  return <section className="made-by" aria-label="Static posts on Instagram"><header><div><h3><Instagram size={22}/> Already on Instagram</h3><p>Tap the ones Filmelo made. {plural(all, 'post')} chosen, out of {list.length} in total.</p></div><div className="week-go"><button type="button" disabled={at >= months.length - 1} onClick={() => setMonth(months[at + 1])} aria-label="Earlier month"><ChevronLeft size={20}/></button><button type="button" disabled={at < 1} onClick={() => setMonth(months[at - 1])} aria-label="Later month"><ChevronRight size={20}/></button></div></header>
    <div className="made-month"><h4>{toDate(`${now}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h4><span><b>{here.length}</b> posted</span><span><b>{ours.length}</b> made by Filmelo</span>{rest.length > 1 && <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => put(rest, true)}>{ours.length ? `Choose the other ${rest.length} too` : `Filmelo made all ${rest.length}`}</button>}</div>
    <ul>{here.map(p => { const on = !!p.task_id, name = postName(p); return <li key={p.id} className={on ? 'on' : ''}><button type="button" aria-pressed={on} disabled={busy === p.id || busy === 'all'} aria-label={`${name}, ${prettyDay(p.day)}. ${on ? 'Made by Filmelo' : 'Not chosen'}`} onClick={() => put([p], !on)}><span className="made-pic"><Pic src={p.picture}/><i>{on ? <Check size={20} strokeWidth={3.4}/> : <Plus size={20} strokeWidth={3}/>}</i></span><b>{name}</b><small>{prettyDay(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}{p.type === 'Carousel' && ', carousel'}</small></button>{p.url && <a href={p.url} target="_blank" rel="noopener noreferrer" aria-label={`See ${name} on Instagram`}>See it</a>}</li>; })}</ul></section>;
};
