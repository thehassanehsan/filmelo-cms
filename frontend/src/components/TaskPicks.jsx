import { useState } from 'react';
import { CalendarDays } from '../lib/icons';
import { addDays, dueDay, prettyDay, toDate, today } from '../lib/tasks';
import { BrandFace } from './BrandFace';
import { SaveBar } from './EditField';
import { Avatar } from './ui';

// The three questions of every task: who, when, and for whom. One tap each.
export const Who = ({ people, value, onChange, many }) => (
  <div className="picks" role="group" aria-label="Who">
    {people.map(p => <button type="button" key={p.id} className="pick-who" aria-pressed={many ? value.includes(p.id) : value === p.id} onClick={() => onChange(!many && value === p.id ? null : p.id)}><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/><span>{p.name.split(' ')[0]}</span></button>)}
  </div>
);

export const When = ({ value: saved, onChange, confirm }) => {
  const [draft, setDraft] = useState(null), value = draft ?? saved, choose = (d) => { if (confirm) setDraft(d); else onChange(d); };
  const now = today(), friday = addDays(now, (5 - toDate(now).getDay() + 7) % 7), week = addDays(now, 7);
  const days = [['Today', now], ['Tomorrow', addDays(now, 1)], ...(friday > addDays(now, 1) ? [['Friday', friday]] : []), ['In a week', week]], other = value && !days.some(d => d[1] === value);
  return <div className="picks wrap" role="group" aria-label="When">
    {days.map(([l, d]) => <button type="button" key={l} className="pick" aria-pressed={value === d} onClick={() => onChange(value === d ? null : d)}>{l}</button>)}
    <label className={`pick pick-date ${other ? 'on' : ''}`}><CalendarDays size={18}/>{other ? prettyDay(value) : 'Pick a day'}<input type="date" value={value || ''} onChange={e => e.target.value ? choose(e.target.value) : onChange(null)} aria-label="Pick a day"/></label>
    {draft && draft !== saved && <div className="edit is-dirty wide"><SaveBar label={`Save ${prettyDay(draft)}`} onSave={() => { onChange(draft); setDraft(null); }} onCancel={() => setDraft(null)}/></div>}
  </div>;
};

// Choose a client; their newest running project is filled in, and can be changed when there are several
export const ForWhom = ({ projects, brands, value, onChange }) => {
  const live = projects.filter(p => !['completed', 'cancelled'].includes(p.status) || p.id === value).sort((a, b) => (dueDay(b) || '').localeCompare(dueDay(a) || ''));
  const clients = [...new Map(live.filter(p => p.client_id).map(p => [p.client_id, p.client_name])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const picked = live.find(p => p.id === value), same = picked ? live.filter(p => p.client_id === picked.client_id) : [];
  return <><div className="picks" role="group" aria-label="For">
    {clients.map(([id, name]) => <button type="button" key={id} className="pick pick-brand" aria-pressed={picked?.client_id === id} onClick={() => onChange(picked?.client_id === id ? null : live.find(p => p.client_id === id).id)}><BrandFace brand={brands.find(b => b.client_id === id) || { name }} size={32}/>{name}</button>)}</div>
    {same.length > 1 && <div className="picks small" role="group" aria-label="Project">{same.map(p => <button type="button" key={p.id} className="pick" aria-pressed={p.id === value} onClick={() => onChange(p.id)}>{p.title}</button>)}</div>}</>;
};
