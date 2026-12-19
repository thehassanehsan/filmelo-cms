import { Link } from 'react-router-dom';
import { prettyDay } from '../lib/tasks';
import { BrandFace } from './BrandFace';

// What is happening right now, always passing by. Hover or touch holds it still.
export const LiveStrip = ({ tasks, month, brands, coming, base, open }) => {
  const brand = (id) => brands.find(b => b.id === id), done = tasks.filter(t => t.status === 'done' && t.completed_at).sort((a, b) => String(b.completed_at).localeCompare(String(a.completed_at))).slice(0, 4), now = tasks.filter(t => t.status === 'in_progress' && t.assignee_name).slice(0, 4);
  const facts = [
    ...now.map(t => ({ k: `n${t.id}`, dot: 'go', go: t.id, name: t.assignee_name.split(' ')[0], text: `is on ${t.title}` })),
    ...month.filter(m => m.active && m.total).map(m => ({ k: `m${m.brand_id}`, brand: brand(m.brand_id), name: brand(m.brand_id)?.name, text: m.posted === m.total ? 'is fully posted' : `${m.edited} of ${m.total} edited`, to: `${base}/brands/${m.brand_id}` })),
    ...coming.filter(s => !s.ready).slice(0, 4).map(s => ({ k: `c${s.brand_id}`, dot: 'hot', name: brand(s.brand_id)?.name, text: `needs a video for ${s.days === 0 ? 'today' : prettyDay(s.date, { weekday: 'long' })}`, to: `${base}/brands/${s.brand_id}?open=posting` })),
    ...done.map(t => ({ k: `d${t.id}`, dot: 'ok', go: t.id, name: t.assignee_name?.split(' ')[0] || t.client_name || 'Someone', text: `finished ${t.title}` })),
  ].filter(f => f.name).sort((a, b) => a.k.slice(-5).localeCompare(b.k.slice(-5))); // mixed, not one kind after another
  if (facts.length < 3) return null;
  const row = (copy) => facts.map(f => { const inside = <>{f.brand ? <BrandFace brand={f.brand} size={30}/> : <i className={f.dot}/>}<b>{f.name}</b> {f.text}</>, p = copy ? { tabIndex: -1 } : {}; return f.to ? <Link key={f.k} to={f.to} {...p}>{inside}</Link> : <button key={f.k} onClick={() => open(f.go)} {...p}>{inside}</button>; });
  return <section className="strip-live" aria-label="Happening now"><div style={{ '--t': `${facts.length * 5}s` }}><span>{row()}</span><span aria-hidden="true">{row(true)}</span></div></section>;
};
