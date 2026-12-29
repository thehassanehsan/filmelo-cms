import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useWorkspace } from '../context/WorkspaceContext';
import { ArrowRight, ChevronDown } from '../lib/icons';
import { STEPS, allOf, countOf, monthWords } from '../lib/steps';
import { prettyDay, today } from '../lib/tasks';
import { BrandFace } from './BrandFace';

const NAMES = { todo: (t) => t.status === 'todo' && !t.footage, doing: (t) => t.status === 'in_progress', review: (t) => t.status === 'review' };
// Every brand's month as a row, every step as a column, and how many videos are at each. Press a row for their names.
export const BrandProgress = ({ month, brands, base }) => {
  const { setTaskId } = useWorkspace(), [open, setOpen] = useState(null), name = prettyDay(today(), { month: 'long' });
  const all = month.filter(p => p.active).map(p => ({ ...p, brand: brands.find(b => b.id === p.brand_id) })).filter(p => p.brand).sort((a, b) => a.edited / allOf(a) - b.edited / allOf(b) || a.brand.name.localeCompare(b.brand.name)), rows = all.filter(allOf), none = all.filter(p => !allOf(p));
  if (!all.length) return null;
  return <section className="month-box flow" aria-label="Brand progress"><header><h2>{name} videos</h2><p>How many videos each brand has at every step. Press a brand to see which.</p></header>
    {rows.length > 0 && <div className="flow-head" aria-hidden="true"><span/>{STEPS.map(s => <b key={s.id} className={`st-${s.id}`}>{s.label}</b>)}</div>}
    {rows.map(p => { const n = countOf(p), on = open === p.brand_id, unnamed = allOf(p) - p.total, ended = [['ready', 'Completed', (p.list || []).filter(t => t.status === 'done' && !t.posted)], ['posted', 'Posted', (p.list || []).filter(t => t.posted)]].filter(x => x[2].length), line = (t) => <button key={t.id} onClick={() => setTaskId(t.id)}>{t.title}</button>; return <div key={p.brand_id} className={`flow-brand ${on ? 'on' : ''}`}>
      <button className="flow-row" aria-expanded={on} onClick={() => setOpen(on ? null : p.brand_id)} aria-label={`${p.brand.name}, ${monthWords(p)}. ${STEPS.map(s => `${s.label} ${n[s.id]}`).join(', ')}`}><span className="flow-who"><BrandFace brand={p.brand} size={44}/><span><b>{p.brand.name}</b><small>{monthWords(p)}</small></span><ChevronDown size={18}/></span>{STEPS.map(s => <i key={s.id} className={`st-${s.id} ${n[s.id] ? '' : 'nil'}`}><b>{n[s.id] || '·'}</b><small>{s.label}</small></i>)}</button>
      {on && <div className="flow-more">{[['shot', 'Shot'], ['uploaded', 'Uploaded']].map(([k, name]) => [k, name, (p.list || []).filter(t => t.status === 'todo' && t.footage === k)]).filter(x => x[2].length).map(([k, name, l]) => <div key={k} className={`st-${k}`}><h3>{name}</h3>{l.map(line)}</div>)}{STEPS.slice(0, 3).map(s => { const l = (p.list || []).filter(NAMES[s.id]); return (l.length > 0 || (s.id === 'todo' && unnamed > 0)) && <div key={s.id} className={`st-${s.id}`}><h3>{s.label}</h3>{l.map(line)}{s.id === 'todo' && unnamed > 0 && <p>{unnamed} more planned, not named in Trello yet</p>}</div>; })}{ended.map(([k, name, l]) => <div key={k} className={`st-${k}`}><h3>{name}</h3>{l.map(line)}</div>)}<Link className="btn btn-secondary btn-sm" to={`${base}/brands/${p.brand_id}`}>Open {p.brand.name} <ArrowRight size={16}/></Link></div>}</div>; })}
    {none.length > 0 && <p className="flow-none"><b>No {name} list yet:</b> {none.map((p, i) => <span key={p.brand_id}>{i > 0 && ', '}<Link to={`${base}/brands/${p.brand_id}`}>{p.brand.name}</Link></span>)}</p>}</section>;
};
