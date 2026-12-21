import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../../utils/api';
import { activityText } from './ActivityAndSettings';
import { ArrowLeft, Check, Clock, DoorIn, DoorOut, Eye, Pointer } from '../../lib/icons';
import { Avatar, Spinner, timeAgo, toast } from '../../components/ui';

// Where someone went in Filmelo, as a diary: each day, each visit, what they looked at and pressed.
const KINDS = [['all', 'Everything'], ['visit', 'Visits'], ['page', 'Pages'], ['tap', 'Buttons'], ['did', 'Changes']];
const clock = (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const day = (d) => { const x = new Date(d), t = new Date(), y = new Date(Date.now() - 864e5); return x.toDateString() === t.toDateString() ? 'Today' : x.toDateString() === y.toDateString() ? 'Yesterday' : x.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); };
export const long = (s) => !s ? '' : s < 60 ? 'under a minute' : s < 3600 ? `${Math.round(s / 60)} min` : `${Math.floor(s / 3600)} h ${Math.round(s % 3600 / 60)} min`;
const said = (e) => e.kind === 'visit' ? ['Opened Filmelo', e.label && `on ${e.label === 'app' ? 'the app' : `a ${e.label}`}`] : e.kind === 'leave' ? ['Left', e.secs ? `after ${long(e.secs)}` : ''] : e.kind === 'page' ? ['Looked at', e.label || e.path] : e.kind === 'tap' ? ['Pressed', `“${e.label}”`] : [activityText(e).verb, activityText(e).what];
const ICON = { visit: DoorIn, leave: DoorOut, page: Eye, tap: Pointer, did: Check };

const Diary = ({ events, everyone }) => {
  const days = []; for (const e of events) { const d = day(e.at); if (days.at(-1)?.d !== d) days.push({ d, list: [] }); days.at(-1).list.push(e); }
  return days.map(({ d, list }) => <section key={d} className="trail-day"><h3>{d}</h3><ol>{list.map(e => { const I = ICON[e.kind] || Eye, [v, w] = said(e); return (
    <li key={`${e.kind}${e.id}`} className={`trail-${e.kind}`}><time>{clock(e.at)}</time><I size={19}/>{everyone && <Link to={`/admin/people/${e.user_id}`} className="trail-who"><Avatar who={e.user_id} initials={e.avatar_initials || e.user_name?.[0] || '?'} size="sm"/><b>{e.user_name}</b></Link>}<span>{v} {w && <b>{w}</b>}</span></li>); })}</ol></section>);
};
const Filter = ({ kind, setKind }) => <div className="trail-kinds" role="group" aria-label="Show">{KINDS.map(([k, l]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>;
const shown = (l, kind) => kind === 'all' ? l : l.filter(e => e.kind === kind || (kind === 'visit' && e.kind === 'leave'));

// One person: used on their page and on Team
export const Trail = ({ who }) => {
  const [d, setD] = useState(null), [kind, setKind] = useState('all'), [busy, setBusy] = useState(false);
  const load = async (before) => { setBusy(true); try { const [t, did] = await Promise.all([api.get(`/trail?user=${who}${before ? `&before=${encodeURIComponent(before)}` : ''}`), before ? [] : api.get(`/activity?user=${who}`)]);
    setD(x => { const events = [...(x && before ? x.events : []), ...t.events, ...did.map(a => ({ ...a, kind: 'did', at: a.created_at }))].sort((a, b) => new Date(b.at) - new Date(a.at)); return { ...t, summary: t.summary || x?.summary, person: t.person || x?.person, events }; }); }
    catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  useEffect(() => { setD(null); load(); }, [who]); // eslint-disable-line react-hooks/exhaustive-deps
  const list = useMemo(() => d ? shown(d.events, kind) : [], [d, kind]);
  if (!d) return <div className="center-pad"><Spinner/></div>;
  const s = d.summary;
  return <div className="trail">
    <div className="trail-sum"><span><b>{s?.last_seen ? timeAgo(s.last_seen) : 'Never'}</b><small>last seen</small></span><span><b>{s?.visits_week ?? 0}</b><small>visits this week</small></span><span><b>{long(s?.secs_week) || '0 min'}</b><small>spent this week</small></span><span><b>{s?.pages_week ?? 0}</b><small>pages this week</small></span></div>
    <Filter kind={kind} setKind={setKind}/>
    {list.length ? <Diary events={list}/> : <p className="quiet">Nothing yet. It fills in from the next time they open Filmelo.</p>}
    {d.more && <button className="btn btn-secondary" disabled={busy} onClick={() => load(d.events.filter(e => e.kind !== 'did').at(-1)?.at)}>{busy ? <Spinner/> : 'Show earlier'}</button>}
  </div>;
};

// Next time they open Filmelo, play these again. Each switches itself off once it has played.
const Next = ({ p }) => {
  const [n, setN] = useState({ film: p.film_next, tour: p.tour_next });
  const flip = (k) => api.put(`/users/${p.id}/next`, { [k]: !n[k] }).then(r => { setN({ film: r.film_next, tour: r.tour_next }); toast.success(r[`${k}_next`] ? 'It plays next time they open Filmelo' : 'Switched off'); }).catch(e => toast.error(e.message));
  return <section className="card next-time"><h2>Next time {p.name.split(' ')[0]} opens Filmelo</h2>{[['film', 'Play the opening film'], ['tour', 'Start the tutorial']].map(([k, l]) => <div key={k} className="next-row"><span>{l}</span><button className="flip" role="switch" aria-checked={!!n[k]} aria-label={l} onClick={() => flip(k)}><i/></button></div>)}<p className="quiet">Each one switches itself off after it plays. Which film people see is under Settings → Opening film.</p></section>;
};

export const TrailPage = () => {
  const { id } = useParams(), [p, setP] = useState(null);
  useEffect(() => { api.get(`/trail?user=${id}`).then(r => setP(r.person)).catch(() => setP(false)); }, [id]);
  if (p === false) return <div className="card"><p>This person isn’t here.</p></div>;
  return <div className="trail-page"><Link to="/admin/activity?tab=people" className="wd-back"><ArrowLeft size={18}/> Everyone</Link>
    {p && <header className="who-head"><Avatar who={p.id} initials={p.avatar_initials || p.name[0]} size="xl"/><div><h1>{p.name}</h1><p className="quiet">{p.role === 'professional' ? 'Team member' : p.role === 'client' ? 'Client' : 'Admin'} · joined {new Date(p.created_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p></div></header>}
    {p && <Next p={p}/>}<Trail who={id}/></div>;
};

// Everyone at once: who has been in lately, then the whole diary
export const Everyone = () => {
  const [people, setPeople] = useState(null), [d, setD] = useState(null), [kind, setKind] = useState('visit');
  useEffect(() => { api.get('/trail/people').then(setPeople).catch(e => toast.error(e.message)); api.get('/trail').then(setD).catch(() => {}); }, []);
  if (!people) return <div className="center-pad"><Spinner/></div>;
  const ago = (x) => x.last_seen ? timeAgo(x.last_seen) : 'Not since this started';
  return <div className="trail">
    <div className="trail-people">{people.map(x => <Link key={x.id} to={`/admin/people/${x.id}`} className="trail-person"><Avatar who={x.id} initials={x.avatar_initials || x.name[0]} size="md"/><span><b>{x.name}</b><small><Clock size={14}/> {ago(x)}{x.visits_week ? ` · ${x.visits_week} ${x.visits_week === 1 ? 'visit' : 'visits'} this week` : ''}</small></span><em className={`role-${x.role}`}>{x.role === 'professional' ? 'Team' : x.role === 'client' ? 'Client' : 'Admin'}</em></Link>)}</div>
    <h2>Everything, newest first</h2><Filter kind={kind} setKind={k => setKind(k === 'did' ? 'all' : k)}/>
    {d && (shown(d.events, kind).length ? <Diary events={shown(d.events, kind)} everyone/> : <p className="quiet">Nothing yet.</p>)}
  </div>;
};
