import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { celebrate } from '../lib/celebrate';
import { Check, ChevronDown, ExternalLink, EyeOff, Skip } from '../lib/icons';
import { addDays, prettyDay, today } from '../lib/tasks';
import { doneCount, mondayOf } from '../lib/posting';
import { homePath } from '../lib/worlds';
import { BrandFace, Ring } from './BrandFace';
import { EditField } from './EditField';
import { toast } from './ui';

// One brand's post on one day, with its checklist
export const PostCard = ({ slot, brand, steps, save, reload, startOpen = false, showDay }) => {
  const { user } = useAuth();
  const [open, setOpen] = useState(startOpen), [more, setMore] = useState(false);
  const n = doneCount(slot, steps), full = n === steps.length, late = !full && slot.date < today() && slot.status !== 'skipped';
  const tick = async (e, s) => {
    const on = !slot.checks[s.id]?.done, r = e.currentTarget.getBoundingClientRect();
    if (on && n + 1 === steps.length) { celebrate(r.left + r.width / 2, r.top); toast.success(`${brand.name} is fully posted`); }
    await save(slot, { checks: { [s.id]: on } });
  };
  const keep = async (body) => !!(await save(slot, body));
  const move = async (to) => { try { await api.post(`/posting/${slot.brand_id}/${slot.date}/move`, { to }); toast.success(`Moved to ${prettyDay(to)}`); reload(); } catch (e) { toast.error(e.message); } };
  if (slot.status === 'skipped') return <div className="post is-skipped"><BrandFace brand={brand} size={34}/><div className="post-name"><b>{brand.name}</b><small>No post this day</small></div><button className="btn btn-ghost btn-sm" onClick={() => save(slot, { status: 'planned' })}>Bring back</button></div>;
  return (
    <article className={`post ${full ? 'is-full' : ''} ${late ? 'is-late' : ''}`}>
      <button className="post-top" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        {!showDay && <BrandFace brand={brand} size={46}/>}
        <span className="post-name"><b>{showDay ? prettyDay(slot.date, { weekday: 'long', day: 'numeric', month: 'short' }) : brand.name}{!showDay && brand.is_private && <EyeOff size={15} aria-label="Private" aria-hidden={false} style={{ marginLeft: 6, verticalAlign: '-2px' }}/>}</b><small>{full ? 'All done' : late ? `${steps.length - n} left to finish` : slot.title || (slot.live[0]?.caption) || 'Not started'}</small></span>
        <Ring value={n} total={steps.length}>{full ? <Check size={17}/> : `${n}/${steps.length}`}</Ring>
      </button>
      {open && <div className="post-body">
        {!slot.checks.live?.done && slot.date >= today() && <button className="ready-btn" aria-pressed={!!slot.checks.ready?.done} onClick={() => save(slot, { checks: { ready: !slot.checks.ready?.done } })}><i><Check size={15} strokeWidth={3}/></i>{slot.checks.ready?.done ? 'The video is ready' : 'Is the video ready? Tap when it is'}</button>}
        <ul className="checks">{steps.map(s => { const c = slot.checks[s.id]; return (
          <li key={s.id}><button aria-pressed={!!c?.done} onClick={e => tick(e, s)}><i><Check size={14}/></i><span>{s.label}</span>{c?.done && c.by && <small>{c.by === 'ORION' ? 'by ORION' : c.by.split(' ')[0]}</small>}</button></li>); })}</ul>
        {slot.live.map(p => <a key={p.url || p.at} className="live-post" href={p.url} target="_blank" rel="noopener noreferrer"><span className="pulse"/><span>{p.type || 'Post'} is live{p.views ? ` · ${p.views.toLocaleString()} views` : ''}</span><ExternalLink size={15}/></a>)}
        <button className="more-toggle" aria-expanded={more} onClick={() => setMore(m => !m)}>Details <ChevronDown size={13}/></button>
        {more && <div className="post-more">
          <EditField label="What’s being posted" value={slot.title} maxLength={255} placeholder="For example: Winter menu reel" onSave={v => keep({ title: v })}/>
          <EditField label="Link to the post" type="url" inputMode="url" value={slot.post_url} placeholder="https://" onSave={v => keep({ post_url: v })}/>
          <EditField area label="Note" rows={2} value={slot.note} onSave={v => keep({ note: v })}/>
          <div className="move"><span>Move to</span>{Array.from({ length: 7 }, (_, i) => addDays(mondayOf(slot.date), i)).filter(d => d !== slot.date).map(d => <button key={d} onClick={() => move(d)}>{prettyDay(d, { weekday: 'short' })}</button>)}</div>
          <div className="post-acts"><button className="btn btn-secondary btn-sm" onClick={() => save(slot, { status: 'skipped' })}><Skip size={16}/> No post this day</button>
            <Link className="btn btn-ghost btn-sm" to={`${homePath(user.role)}/brands/${brand.id}`}>Open brand</Link></div>
        </div>}
      </div>}
    </article>
  );
};
