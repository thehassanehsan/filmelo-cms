import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, Sliders } from '../lib/icons';
import { useGet } from '../lib/useGet';
import { toDate } from '../lib/tasks';
import { many } from '../lib/worldData';
import { Few } from './Fold';
import { PostLine, big } from './PostLine';
import { Spinner } from './ui';

const video = (p) => /reel|video/i.test(p.type), KINDS = [['Videos', video], ['Designs', p => !video(p)], ['Everything', () => true]];
const named = (m) => toDate(`${m}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }), daysIn = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();

// What a brand has posted: one month at a time, videos first. Search and the calendar wait behind one button.
export const Library = ({ brand }) => {
  const [month, setMonth] = useState(''), [typed, setTyped] = useState(''), [q, setQ] = useState(''), [kind, setKind] = useState(null), [day, setDay] = useState(null), [best, setBest] = useState(false), [tools, setTools] = useState(false);
  useEffect(() => { const id = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(id); }, [typed]);
  const got = useGet([`/posts?${new URLSearchParams({ ...(brand && { brand }), ...(month && { month }), ...(q && { q }) })}`]), [last, setLast] = useState(null);
  useEffect(() => { if (got) setLast(got[0]); }, [got]);
  const d = got?.[0] || last;
  if (!d) return <div className="center-pad"><Spinner/></div>;
  if (!d.months.length && !q) return <p className="quiet">Nothing here yet. Posts arrive by themselves once ORION has read Instagram.</p>;
  const now = kind || (d.posts.some(video) ? 'Videos' : 'Everything'), test = KINDS.find(k => k[0] === now)[1], kept = d.posts.filter(test), list = kept.filter(p => !day || p.day === day), shown = best ? [...list].sort((a, b) => (b.stats?.views || 0) - (a.stats?.views || 0)) : list;
  const at = d.months.findIndex(m => m.month === d.month), older = d.months[at + 1], newer = d.months[at - 1], go = (m) => { setDay(null); setMonth(m); }, word = now === 'Videos' ? 'video' : now === 'Designs' ? 'design' : 'post', views = shown.reduce((s, p) => s + (p.stats?.views || 0), 0);
  return <div className="lib">
    <div className="lib-month"><button onClick={() => go(older.month)} disabled={!older || !!q} aria-label="Earlier month"><ChevronLeft size={24}/></button><h3>{q ? 'Every month' : named(d.month)}</h3><button onClick={() => go(newer.month)} disabled={!newer || !!q} aria-label="Later month"><ChevronRight size={24}/></button></div>
    <div className="lib-sum"><p><b>{shown.length}</b> {shown.length === 1 ? word : `${word}s`}{day ? ` on ${Number(day.slice(8))} ${named(d.month).split(' ')[0]}` : q ? ' found' : ' posted'}{views > 0 && <span>{big(views)} views</span>}</p>
      <div><div className="two" role="group" aria-label="Type">{KINDS.filter(([k, f]) => k === 'Everything' || k === now || d.posts.some(f)).map(([k, f]) => <button key={k} aria-pressed={now === k} onClick={() => { setKind(k); setDay(null); }}>{k} <b>{d.posts.filter(f).length}</b></button>)}</div><button className="task-find" aria-expanded={tools} aria-label="Search and calendar" title="Search and calendar" onClick={() => { setTools(!tools); if (tools) { setTyped(''); setQ(''); setDay(null); setBest(false); } }}><Sliders size={20}/></button></div></div>
    {tools && <div className="lib-tools"><div className="search-bar"><Search size={16}/><input type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Search every caption" aria-label="Search every caption"/></div><button className="pick" aria-pressed={best} onClick={() => setBest(!best)}>Most watched first</button>
      {d.month && !q && <div className="month"><div className="month-grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <small key={i}>{x}</small>)}
        {Array.from({ length: daysIn(d.month) }, (_, i) => { const key = `${d.month}-${String(i + 1).padStart(2, '0')}`, n = kept.filter(p => p.day === key).length; return <button key={key} style={i ? undefined : { gridColumnStart: (toDate(key).getDay() + 6) % 7 + 1 }} className={n ? `has n${Math.min(3, n)}` : ''} disabled={!n} aria-pressed={day === key} aria-label={`${i + 1}, ${many(n, 'post')}`} onClick={() => setDay(day === key ? null : key)}>{i + 1}{n > 1 && <i>{n}</i>}</button>; })}</div></div>}</div>}
    <Few key={`${d.month}${now}${day}${q}${best}`} n={8} empty={q ? 'No caption has those words.' : 'Nothing of this kind this month.'}>{shown.map(p => <PostLine key={p.id} p={p} brand={brand ? null : d.brands.find(b => b.id === p.brand_id)}/>)}</Few></div>;
};
