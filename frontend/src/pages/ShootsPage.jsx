import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { onColor } from '../lib/color';
import { addDays, dayKey, prettyDay, toDate, today } from '../lib/tasks';
import { mondayOf } from '../lib/posting';
import { clock, dayLong, shootDone, shootWords, tally } from '../lib/shoots';
import { Camera, Check, ChevronLeft, ChevronRight, MapPin, Plus } from '../lib/icons';
import { BrandFace } from '../components/BrandFace';
import { ShootSheet } from '../components/ShootSheet';
import { Avatar, PrivateTag, Spinner, plural } from '../components/ui';

const paint = (s) => ({ '--b': s.brand.color || '#3A4254', '--on-b': onColor(s.brand.color || '#3A4254') });
const step = (m, n) => { const [y, x] = m.split('-').map(Number); return dayKey(new Date(y, x - 1 + n, 1)).slice(0, 7); };

// A month of shooting days. Pick a day to see what's filmed on it, or to add a shoot.
export const ShootsPage = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), admin = user.role === 'admin', now = today(), [params, setParams] = useSearchParams(), wanted = params.get('shoot'), [open, setOpen] = useState(null), [day, setDay] = useState(now), [month, setMonth] = useState(now.slice(0, 7));
  useEffect(() => { if (wanted) { setOpen(wanted); setParams({}, { replace: true }); } }, [wanted, setParams]);
  const first = mondayOf(`${month}-01`), last = dayKey(new Date(Number(month.slice(0, 4)), Number(month.slice(5)), 0)), weeks = Math.ceil((toDate(last) - toDate(first) + 864e5) / 6048e5), days = Array.from({ length: weeks * 7 }, (_, i) => addDays(first, i));
  const got = useGet([`/shoots?from=${first}&to=${days[days.length - 1]}`]), list = got?.[0], on = (d) => (list || []).filter(s => s.day === d), here = on(day);
  const go = (n) => { const m = step(month, n); setMonth(m); setDay(m === now.slice(0, 7) ? now : `${m}-01`); }, add = (d) => setPanel({ create: { kind: 'shoot', day: d } });
  const next = (list || []).filter(s => s.day > day && s.day.startsWith(month)).slice(0, 3);
  return <div className="shoots"><div className="wk-top"><h2>{toDate(`${month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><div className="week-go"><button onClick={() => go(-1)} aria-label="Previous month"><ChevronLeft size={20}/></button>{month !== now.slice(0, 7) && <button onClick={() => { setMonth(now.slice(0, 7)); setDay(now); }}>This month</button>}<button onClick={() => go(1)} aria-label="Next month"><ChevronRight size={20}/></button></div></div>
    <div className="shoot-cols"><div className="cal" role="group" aria-label="Days">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(d => <b key={d} className="cal-day" aria-hidden="true">{d}</b>)}
      {days.map(d => { const l = on(d); return <button type="button" key={d} className={`cal-cell ${d.startsWith(month) ? '' : 'out'} ${d === now ? 'is-today' : ''} ${l.length ? 'has' : ''}`} aria-pressed={d === day} aria-label={`${prettyDay(d, { weekday: 'long', day: 'numeric', month: 'long' })}, ${l.length ? l.map(s => s.title).join(', ') : 'no shoots'}`} onClick={() => setDay(d)}><i>{toDate(d).getDate()}</i>{l.slice(0, 3).map(s => <span key={s.id} className="cal-shoot" style={paint(s)}>{shootDone(s) && <Check size={13} strokeWidth={3.6}/>}<em>{s.title.replace(/^shooting of /i, '')}</em></span>)}{l.length > 3 && <small>{l.length - 3} more</small>}</button>; })}</div>
      <section className="shoot-day" aria-label={dayLong(day)}><header><h2>{day === now ? 'Today' : prettyDay(day, { weekday: 'long' })}</h2><p>{prettyDay(day, { day: 'numeric', month: 'long' })}</p></header>
        {!list ? <div className="center-pad"><Spinner/></div> : here.length ? here.map(s => { const n = tally(s); return <button type="button" key={s.id} className="shoot-card" style={paint(s)} onClick={() => setOpen(s.id)}><span className="shoot-card-top"><BrandFace brand={s.brand} size={52}/><span><b>{s.title}<PrivateTag on={s.is_private}/></b><small>{[clock(s.start_time), plural(n.all, 'video')].filter(Boolean).join(', ')}</small></span><Camera size={40}/></span>
          <span className="shoot-card-in">{n.all > 0 && <span className="shoot-bar" aria-hidden="true"><i className="s-uploaded" style={{ flexGrow: n.up }}/><i className="s-shot" style={{ flexGrow: n.shot - n.up }}/><i style={{ flexGrow: n.all - n.shot }}/></span>}<strong>{shootWords(s)}</strong>{s.place && <span className="shoot-place"><MapPin size={17}/> {s.place}</span>}{s.crew.length > 0 && <span className="shoot-crew">{s.crew.slice(0, 5).map(u => <Avatar key={u.id} initials={u.avatar_initials || u.name[0]} size="sm"/>)} {s.crew.map(u => u.name.split(' ')[0]).join(', ')}</span>}</span></button>; }) : <p className="shoot-none">Nothing to shoot this day.</p>}
        {admin && <button type="button" className="btn btn-primary btn-lg" data-tour="add-shoot" onClick={() => add(day)}><Plus size={19} strokeWidth={3}/> Add a shoot</button>}
        {next.length > 0 && <div className="shoot-next"><h3>Coming up</h3>{next.map(s => <button type="button" key={s.id} onClick={() => setDay(s.day)} style={paint(s)}><i/><b>{s.title}</b><small>{prettyDay(s.day, { weekday: 'short', day: 'numeric', month: 'short' })}</small></button>)}</div>}</section></div>
    {open && <ShootSheet key={open} id={open} onClose={() => setOpen(null)}/>}</div>;
};
