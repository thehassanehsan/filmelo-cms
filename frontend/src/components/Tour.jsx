import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, Play, X } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useFeed } from '../lib/look';
import { play } from '../lib/sound';
import { LEVELS, tourSteps } from '../lib/tour';
import { homePath } from '../lib/worlds';
import { PALS, Pal } from './Buddy';

const KEY = 'fm_tour', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }, save = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* private mode */ } };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden'; };
const findIt = (at) => { for (const q of at) { const el = [...document.querySelectorAll(q)].find(visible); if (el) return el; } return null; };

// Words appear one by one, like in a game. A tap shows the rest at once.
const Says = ({ text, full, onDone }) => {
  const [n, setN] = useState(full || calm() ? text.length : 0), done = useRef(onDone); done.current = onDone;
  useEffect(() => { if (full) setN(text.length); }, [full, text]);
  useEffect(() => { if (n >= text.length) { done.current(); return undefined; } const id = setTimeout(() => setN(n + 2), 24); return () => clearTimeout(id); }, [n, text]);
  return <p><span aria-hidden="true">{text.slice(0, n)}<i>{text.slice(n)}</i></span><span className="sr-only">{text}</span></p>;
};

// The room goes dark, one thing stays lit, and a friend says what it is for
const Walk = ({ steps, onEnd, onQuit }) => {
  const nav = useNavigate(), [i, setI] = useState(0), [spot, setSpot] = useState(null), [said, setSaid] = useState(false), [skip, setSkip] = useState(false), box = useRef(), bubble = useRef(), way = useRef(1), el = useRef(null), [pos, setPos] = useState(null), step = steps[i];
  const go = useCallback((d) => { way.current = d; if (d > 0 && i === steps.length - 1) { onEnd(); return; } if (i + d < 0) return; play('stage', (i + d) % 4); setI(i + d); }, [i, steps.length, onEnd]), goRef = useRef(); goRef.current = go;
  // Go to the page, wait for the thing to be there, bring it into view and follow it
  useEffect(() => {
    let on = true, tries = 0, id; el.current = null; setSpot(null); setPos(null); setSaid(false); setSkip(false);
    if (location.pathname !== step.path) nav(step.path); else window.scrollTo({ top: 0 });
    const hunt = () => {
      if (!on) return; const found = location.pathname === step.path && !document.querySelector('.page .spinner-lg') && findIt(step.at);
      if (!found) { if (++tries > 45) { if (i === 0 && way.current < 0) way.current = 1; goRef.current(way.current); return; } id = setTimeout(hunt, 100); return; }
      el.current = found; const r = found.getBoundingClientRect(); const inPage = !!found.closest('.page'); if (inPage && (r.height > innerHeight * .4 || r.top < 76 || r.bottom > innerHeight - 60)) window.scrollTo({ top: r.height > innerHeight * .4 ? scrollY + r.top - 84 : scrollY + r.top - innerHeight / 2 + r.height / 2, behavior: 'instant' });
      const follow = () => { if (!on) return; const e = el.current?.isConnected && visible(el.current) ? el.current : (el.current = findIt(step.at)); if (e) { const q = e.getBoundingClientRect(), p = 7, t = Math.max(inPage ? Math.max(6, document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) : 6, q.top - p), l = Math.max(6, q.left - p), w = Math.min(innerWidth - 6, q.right + p) - l, all = Math.min(q.bottom + p, innerHeight - 6) - t, h = all > innerHeight * .25 ? Math.min(all, Math.max(110, innerHeight - t - 345)) : all; setSpot(o => o && Math.abs(o.t - t) + Math.abs(o.l - l) + Math.abs(o.w - w) + Math.abs(o.h - h) < 1 ? o : { t, l, w, h, round: getComputedStyle(e).borderRadius }); } id = setTimeout(follow, 90); };
      id = setTimeout(follow, 60);
    };
    id = setTimeout(hunt, 80); return () => { on = false; clearTimeout(id); };
  }, [i, step, nav]);
  // Put the bubble where there is room, and the arrow between the two
  useLayoutEffect(() => {
    if (!spot || !bubble.current) return; const b = bubble.current, W = b.offsetWidth, H = b.offsetHeight, gap = 58, { t, l, w, h } = spot, cx = l + w / 2, cy = t + h / 2, clampX = (x) => Math.max(12, Math.min(innerWidth - W - 12, x)), clampY = (y) => Math.max(12, Math.min(innerHeight - H - 12, y));
    const below = innerHeight - (t + h), right = innerWidth - (l + w);
    setPos(below >= H + gap + 12 ? { x: clampX(cx - W / 2), y: t + h + gap, a: [cx, t + h + 8, 0] } : t >= H + gap + 12 ? { x: clampX(cx - W / 2), y: t - gap - H, a: [cx, t - 46, 180] } : right >= W + gap + 12 ? { x: l + w + gap, y: clampY(cy - H / 2), a: [l + w + 27, cy - 19, -90] } : l >= W + gap + 12 ? { x: l - gap - W, y: clampY(cy - H / 2), a: [l - 27, cy - 19, 90] } : { x: clampX(cx - W / 2), y: innerHeight - H - 12, a: null });
  }, [spot]);
  const tap = () => { if (!spot) return; if (!said) setSkip(true); else go(1); };
  useEffect(() => { const was = document.activeElement; const k = (e) => { if (e.key === 'Tab') { const f = [...box.current.querySelectorAll('button')], at = f.indexOf(document.activeElement); e.preventDefault(); f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); return; } e.stopPropagation(); if (e.key === 'Escape') onQuit(); if (e.key === 'ArrowRight') { e.preventDefault(); goRef.current(1); } if (e.key === 'ArrowLeft') { e.preventDefault(); goRef.current(-1); } }; document.addEventListener('keydown', k, true); return () => { document.removeEventListener('keydown', k, true); was?.focus?.(); }; }, [onQuit]);
  useEffect(() => { if (pos) box.current?.querySelector('.tour-next')?.focus({ preventScroll: true }); }, [!!pos, i]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="tour" role="dialog" aria-modal="true" aria-label="Tutorial" ref={box} onClick={tap}>
    <div className={`tour-hole ${spot ? '' : 'closed'}`} style={spot ? { top: spot.t, left: spot.l, width: spot.w, height: spot.h, borderRadius: spot.round === '0px' ? 12 : spot.round } : undefined}><i/></div>
    {pos?.a && <svg key={`a${i}`} className="tour-arrow" viewBox="0 0 40 40" style={{ left: pos.a[0] - 20, top: pos.a[1], '--r': `${pos.a[2]}deg` }} aria-hidden="true"><path d="M20 37V8M7 20L20 6l13 14"/></svg>}
    {!spot && <button className="tour-quit" onClick={e => { e.stopPropagation(); onQuit(); }}><X size={18}/> Skip</button>}
    {spot && <div className="tour-say" ref={bubble} key={i} style={pos ? { left: pos.x, top: pos.y } : { visibility: 'hidden' }} onClick={e => { e.stopPropagation(); if (!said) setSkip(true); }}>
      <span className="tour-pal"><Pal who={step.who} mood={said ? 'happy' : 'cheer'} size={92}/></span><div className="tour-words"><small>{PALS[step.who]}</small><h2>{step.title}</h2><Says text={step.text} full={skip} onDone={() => setSaid(true)}/></div>
      <footer><button className="tour-skip" data-quiet onClick={e => { e.stopPropagation(); onQuit(); }}>Skip</button><span className="tour-dots" role="img" aria-label={`Step ${i + 1} of ${steps.length}`}>{steps.map((_, n) => <i key={n} className={n === i ? 'on' : n < i ? 'past' : ''}/>)}</span>{i > 0 && <button className="tour-back" data-quiet onClick={e => { e.stopPropagation(); go(-1); }} aria-label="Back"><ChevronLeft size={20}/></button>}<button className="tour-next" data-quiet onClick={e => { e.stopPropagation(); go(1); }}>{i === steps.length - 1 ? 'Finish' : 'Next'} <ArrowRight size={17}/></button></footer></div>}</div>;
};

// Start page: two short levels, marked when finished
const Pick = ({ user, done, over, onGo, onClose }) => {
  const box = useRef(), next = LEVELS.find(l => !done?.[l.id]); useEffect(() => { const was = document.activeElement; box.current?.querySelector('.tour-level.next, .tour-level')?.focus(); const k = (e) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); was?.focus?.(); }; }, [onClose]);
  return <div className="tour" role="dialog" aria-modal="true" aria-label="Tutorial" ref={box} onClick={e => e.target === e.currentTarget && onClose()}><div className="tour-hole closed"/>
    {over && <div className="tour-paper" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}vw`, '--d': `${(i % 9) * .13}s`, '--s': `${i * 47 % 360}deg` }}/>)}</div>}
    <div className="tour-start"><div className="tour-crew"><Pal who="lens" size={74} mood={over ? 'cheer' : 'happy'}/><Pal who="clap" size={112} mood="cheer"/><Pal who="ping" size={74} mood={over ? 'cheer' : 'happy'}/><Pal who="tick" size={74} mood={over ? 'cheer' : 'happy'}/></div>
      <h2>{over ? next ? 'Nicely done!' : 'You know Filmelo now' : `Hi ${user.name.split(' ')[0]}! Want a look around?`}</h2><p>{over ? next ? 'One more short one and you know it all.' : 'Press the ? on top whenever you want us back.' : 'We’ll show you, one thing at a time. You can stop whenever you like.'}</p>
      {LEVELS.map((l, i) => <button key={l.id} className={`tour-level ${done?.[l.id] ? 'done' : ''} ${l === next ? 'next' : ''}`} onClick={() => onGo(l.id)}><b>{done?.[l.id] ? <Check size={22} strokeWidth={3.4}/> : i + 1}</b><span>{l.title}<small>{i ? 'How a video moves along. Half a minute.' : 'About a minute.'}</small></span><Play size={22}/></button>)}
      <button className="tour-later" onClick={onClose}>{over && !next ? 'Done' : 'Not now'}</button></div></div>;
};

export const Tour = () => {
  const { user } = useAuth(), feed = useFeed(), { setPanel, setTaskId } = useWorkspace(), nav = useNavigate(), base = homePath(user.role), [mode, setMode] = useState(null), [done, setDone] = useState(read), steps = useMemo(() => mode?.level ? tourSteps(mode.level, user, feed, base) : [], [mode, user, feed, base]);
  useEffect(() => {
    const open = () => { setPanel(null); setTaskId(null); setDone(read()); setMode({ pick: true }); }; window.addEventListener('fm:tour', open);
    const id = read() ? 0 : setTimeout(() => { if (!document.querySelector('.modal-overlay, .story, .sheet-back, .intro')) open(); }, 2600); // the very first visit on this device
    return () => { window.removeEventListener('fm:tour', open); clearTimeout(id); };
  }, [setPanel, setTaskId]);
  const close = useCallback(() => { save({ seen: 1 }); setMode(null); }, []), end = useCallback(() => { save({ [mode?.level]: 1 }); setDone(read()); play('done', 2); nav(base); setMode({ pick: true, over: true }); }, [mode, nav, base]);
  if (!mode) return null;
  return createPortal(mode.pick ? <Pick user={user} done={done} over={mode.over} onClose={close} onGo={level => { play('whoosh'); setMode({ level }); }}/> : <Walk key={mode.level} steps={steps} onEnd={end} onQuit={close}/>, document.body);
};
