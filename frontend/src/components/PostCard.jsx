import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { celebrate } from '../lib/celebrate';
import { Check, ChevronDown, ExternalLink, EyeOff, Skip } from '../lib/icons';
import { addDays, prettyDay, today } from '../lib/tasks';
import { doneCount, extrasOf, isPosted, mondayOf } from '../lib/posting';
import { homePath } from '../lib/worlds';
import { BrandFace } from './BrandFace';
import { EditField } from './EditField';
import { PickVideo, VideoChip, linkPost } from './PostLink';
import { toast } from './ui';

// One brand's post on one day. The big button says it's out; the extras open underneath.
export const PostCard = ({ slot, brand, steps, save, reload, startOpen = false, showDay, last, made = [] }) => {
  const { user } = useAuth(), [open, setOpen] = useState(startOpen), [more, setMore] = useState(false), [which, setWhich] = useState(false), admin = user.role === 'admin', videos = slot.videos || [];
  const extras = extrasOf(steps), n = doneCount(slot, extras), out = isPosted(slot), late = !out && slot.date < today() && slot.status !== 'skipped', ready = !!slot.checks.ready?.done;
  const live = async (e) => { const r = e.currentTarget.getBoundingClientRect(); if (!out) { celebrate(r.left + r.width / 2, r.top); toast.success(last ? 'Every brand is posted. That’s the whole day done.' : `${brand.name} is posted`); } await save(slot, { checks: { live: !out } }); };
  // Saying which video it was links the two: the card, the calendar and Posted all show it
  const asks = out && admin && !(videos.some(v => v.kind !== 'static') || (videos.length && !slot.live.some(p => /reel|video/i.test(p.type)))) && slot.date <= today(), choices = asks ? made.filter(t => !t.on).slice(0, 8) : [], was = async (t) => { try { await linkPost(t.id, { date: slot.date }); reload(); } catch (e) { toast.error(e.message); } }, caption = slot.live.map(p => p.caption).join(' ');
  const keep = async (body) => !!(await save(slot, body));
  const move = async (to) => { try { await api.post(`/posting/${slot.brand_id}/${slot.date}/move`, { to }); toast.success(`Moved to ${prettyDay(to)}`); reload(); } catch (e) { toast.error(e.message); } };
  if (slot.status === 'skipped') return <div className="post is-skipped"><BrandFace brand={brand} size={34}/><div className="post-name"><b>{brand.name}</b><small>No post this day</small></div><button className="btn btn-ghost btn-sm" onClick={() => save(slot, { status: 'planned' })}>Bring back</button></div>;
  const words = videos.length ? videos.map(v => v.title).join(', ') : slot.title || String(slot.live[0]?.caption || '').split('\n').find(x => x.trim());
  return (
    <article className={`post ${out ? 'is-full' : ''} ${late ? 'is-late' : ''}`} aria-label={brand.name}>
      <div className="post-line-top"><button className="post-top" onClick={() => setOpen(o => !o)} aria-expanded={open}>
        {!showDay && <BrandFace brand={brand} size={48}/>}
        <span className="post-name"><b>{showDay ? prettyDay(slot.date, { weekday: 'long', day: 'numeric', month: 'short' }) : brand.name}{!showDay && brand.is_private && <EyeOff size={15} aria-label="Private" aria-hidden={false} style={{ marginLeft: 6, verticalAlign: '-2px' }}/>}</b>{(words || late || (!out && ready)) && <small>{words || (late ? 'Didn’t go out' : 'Video ready')}</small>}
          {extras.length > 0 && <em>Extras {n}/{extras.length} <ChevronDown size={14}/></em>}</span></button>
        <button className="post-live" data-quiet aria-pressed={out} aria-label={out ? `${brand.name} is posted. Press to undo` : `Mark ${brand.name} posted`} onClick={live}><Check size={18} strokeWidth={3.4}/><span>{out ? 'Posted' : 'Mark posted'}</span></button></div>
      {asks && <div className="post-which"><b>Which video was it?</b>{which ? <PickVideo brand={brand.id} to={{ date: slot.date }} hint={`${slot.title} ${caption}`} onDone={() => { setWhich(false); reload(); }}/> : <div className="picks wrap">{choices.map(t => <button type="button" key={t.id} className="pick" onClick={() => was(t)}>{t.title}</button>)}<button type="button" className="pick" onClick={() => setWhich(true)}>{choices.length ? 'Another one' : 'Link the video'}</button></div>}</div>}
      {open && <div className="post-body">
        {videos.length > 0 && <div className="went-videos">{videos.map(v => <VideoChip key={v.id} v={v} own={admin}/>)}{admin && (which ? <PickVideo brand={brand.id} to={{ date: slot.date }} hint={caption} onDone={() => { setWhich(false); reload(); }}/> : <button type="button" className="few-more" onClick={() => setWhich(true)}>Link another video to this day</button>)}</div>}
        {!out && slot.date >= today() && <button className="ready-btn" aria-pressed={ready} onClick={() => save(slot, { checks: { ready: !ready } })}><i><Check size={15} strokeWidth={3}/></i>{ready ? 'The video is ready' : 'Is the video ready? Tap when it is'}</button>}
        <ul className="checks">{extras.map(s => { const c = slot.checks[s.id]; return (
          <li key={s.id}><button aria-pressed={!!c?.done} onClick={() => save(slot, { checks: { [s.id]: !c?.done } })}><i><Check size={14}/></i><span>{s.label}</span>{c?.done && c.by && <small>{c.by === 'ORION' ? 'by ORION' : c.by.split(' ')[0]}</small>}</button></li>); })}</ul>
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
