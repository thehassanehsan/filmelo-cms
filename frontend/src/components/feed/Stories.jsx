import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { api } from '../../utils/api';
import { useGet } from '../../lib/useGet';
import { play } from '../../lib/sound';
import { COLS, prettyDay, stageOf, tasksChanged, today } from '../../lib/tasks';
import { Check, ChevronLeft, ChevronRight, Plus, X } from '../../lib/icons';
import { BrandFace } from '../BrandFace';
import { WhoButton } from '../Give';
import { big } from '../PostLine';
import { artFor, artUrl } from '../../lib/art';
import { Spinner, toast } from '../ui';
import { Poster } from './Poster';

const KEY = 'fm_stories', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
// What a brand's story says right now. A new ring appears when any of it changes.
const news = (b) => [b.p?.total, b.p?.edited, b.p?.posted, b.p?.last, b.soon?.date, b.soon?.ready, b.open.length, b.nobody].join('/');

export const StoryRow = ({ brands, onNew, onOpen }) => {
  const [seen, setSeen] = useState(read);
  useEffect(() => { const f = () => setSeen(read()); addEventListener('fm:seen', f); return () => removeEventListener('fm:seen', f); }, []);
  const list = [...brands].sort((a, b) => (seen[a.id] === news(a)) - (seen[b.id] === news(b)) || b.need - a.need);
  return <nav className="stories" aria-label="Brand stories">{onNew && <button onClick={onNew}><span className="story-ring add"><i><Plus size={26} strokeWidth={2.6}/></i></span><small>New task</small></button>}
    {list.map(b => <button key={b.id} onClick={() => onOpen(list.map(x => x.id), b.id)} aria-label={`${b.name}, ${seen[b.id] === news(b) ? 'seen' : 'new'}`}><span className={`story-ring ${seen[b.id] === news(b) ? 'seen' : ''}`}><BrandFace brand={b} size={62}/></span><small>{b.name}</small></button>)}</nav>;
};

// Full screen, one thing at a time: the month, the next post, who is on what, and the last video that went out
export const StoryView = ({ order, start, brands, base, admin, onClose }) => {
  const [at, setAt] = useState(Math.max(0, order.indexOf(start))), [slide, setSlide] = useState(0), [hold, setHold] = useState(false), b = brands.find(x => x.id === order[at]), got = useGet([`/posts?brand=${b.id}`]), box = useRef(), down = useRef(0), [ready, setReady] = useState(null);
  const p = b.p, last = got?.[0].posts?.find(x => /reel|video/i.test(x.type)) || got?.[0].posts?.[0];
  const slides = [...(p?.total ? ['month'] : []), ...(b.soon ? ['next'] : []), ...(b.open.length ? ['work'] : []), 'last'], n = Math.min(slide, slides.length - 1), now = slides[n];
  const brand = (i) => { if (i < 0) { setSlide(0); return; } if (i >= order.length) { onClose(); return; } setAt(i); setSlide(0); setReady(null); play('whoosh'); };
  const next = () => n < slides.length - 1 ? setSlide(n + 1) : brand(at + 1), back = () => n > 0 ? setSlide(n - 1) : brand(at - 1), go = useRef(); go.current = { next, back };
  useEffect(() => { try { const s = read(); s[b.id] = news(b); localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } dispatchEvent(new Event('fm:seen')); }, [b.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const was = document.activeElement; box.current?.focus(); document.body.style.overflow = 'hidden'; const k = (e) => { if (document.querySelector('.modal-overlay')) return; if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go.current.next(); if (e.key === 'ArrowLeft') go.current.back(); }; addEventListener('keydown', k); return () => { removeEventListener('keydown', k); document.body.style.overflow = ''; was?.focus?.(); }; }, [onClose]);
  const say = async () => { const v = !(ready ?? b.soon.ready); setReady(v); play('stage', v ? 3 : 1); try { await api.put(`/posting/${b.id}/${b.soon.date}`, { checks: { ready: v } }); tasksChanged(); } catch (e) { setReady(!v); toast.error(e.message); } };
  const isReady = ready ?? b.soon?.ready, left = p ? p.total - p.edited : 0;
  return createPortal(<div className="story" role="dialog" aria-modal="true" aria-label={`${b.name} story`} tabIndex={-1} ref={box} style={{ '--c': b.color || '#7443F0' }}>
    <button className="story-side" onClick={back} aria-label="Back"><ChevronLeft size={26}/></button>
    <div className={`story-card ${hold ? 'held' : ''}`}>
      <div className="story-bars" aria-hidden="true">{slides.map((s, i) => <i key={`${b.id}${s}`} className={i < n ? 'done' : i === n ? 'now' : ''}><em onAnimationEnd={next}/></i>)}</div>
      <header><Link to={`${base}/brands/${b.id}`} onClick={onClose}><BrandFace brand={b} size={40}/><b>{b.name}</b></Link><button onClick={onClose} aria-label="Close"><X size={26}/></button></header>
      <div className="story-tap" onPointerDown={() => { down.current = Date.now(); setHold(true); }} onPointerUp={e => { setHold(false); if (Date.now() - down.current > 350) return; const r = e.currentTarget.getBoundingClientRect(); e.clientX - r.left < r.width * .32 ? back() : next(); }} onPointerLeave={() => setHold(false)} onPointerCancel={() => setHold(false)}/>
      {now !== 'last' && <img className={`story-art a-${now}`} src={artUrl(artFor(b))} alt="" draggable="false"/>}
      <div className="story-body" key={`${b.id}${now}`} aria-live="polite">
        {now === 'month' && <><p>{prettyDay(today(), { month: 'long' })}</p><h2><strong>{p.edited}</strong> of {p.total}<br/>videos edited</h2><span className="story-bar"><i style={{ transform: `scaleX(${p.edited / p.total})` }}/></span><p>{p.posted} posted{left ? `, ${left} still to make` : '. All done!'}</p></>}
        {now === 'next' && <><p>Next post</p><h2>{b.soon.days === 0 ? 'Today' : b.soon.days === 1 ? 'Tomorrow' : prettyDay(b.soon.date, { weekday: 'long' })}</h2><p>{isReady ? 'The video is ready.' : 'No video is ready yet.'}</p><button className={`story-do ${isReady ? 'on' : ''}`} onClick={say}><Check size={20} strokeWidth={3.5}/> {isReady ? 'Ready' : 'It’s ready'}</button></>}
        {now === 'work' && <><p>{b.open.length} still open</p><h2>Who is on what</h2><ul>{b.open.slice(0, 4).map(t => <li key={t.id}><WhoButton t={t}/><span><b>{t.title}</b><small>{COLS.find(c => c.key === stageOf(t)).label}{t.assignee_name ? `, ${t.assignee_name.split(' ')[0]}` : ''}</small></span></li>)}</ul></>}
        {now === 'last' && (!got ? <Spinner/> : last ? <><p>Last posted, {prettyDay(last.day, { day: 'numeric', month: 'long' })}</p><Poster brand={b} title={last.alias || (last.caption || last.type).split('\n')[0]} seed={last.id} src={last.picture}/><p>{last.stats?.views ? `${big(last.stats.views)} views` : last.type}</p></> : <><p>Posted</p><h2>Nothing has gone out yet</h2></>)}
      </div>
      <footer><Link to={`${base}/brands/${b.id}${now === 'last' ? '?tab=posted' : ''}`} onClick={onClose}>Open {b.name}</Link></footer>
    </div>
    <button className="story-side" onClick={next} aria-label="Next"><ChevronRight size={26}/></button></div>, document.body);
};
