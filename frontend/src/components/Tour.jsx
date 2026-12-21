import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Check, ChevronLeft, X } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { api } from '../utils/api';
import { useFeed } from '../lib/look';
import { endPractice, setWorld, startPractice } from '../lib/practice';
import { play } from '../lib/sound';
import { PORTAL, levelsFor } from '../lib/tour';
import { homePath } from '../lib/worlds';
import { PALS, Pal } from './Buddy';

const KEY = 'fm_tour', read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } }, save = (v) => { try { localStorage.setItem(KEY, JSON.stringify({ ...read(), ...v })); } catch { /* private mode */ } };
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches, high = () => window.visualViewport?.height || innerHeight;
const visible = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(el).visibility !== 'hidden'; };
const findIt = (at) => { for (const q of at) { const el = [...document.querySelectorAll(q)].find(x => visible(x) && !x.closest('.tour')); if (el) return el; } return null; };
// Writes in a field the way a person would, so the page notices
const write = (el, v) => { const P = { SELECT: HTMLSelectElement, TEXTAREA: HTMLTextAreaElement }[el.tagName] || HTMLInputElement; Object.getOwnPropertyDescriptor(P.prototype, 'value').set.call(el, v); el.dispatchEvent(new Event(el.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true })); };

// Words appear one by one, like in a game. A tap shows the rest at once.
const Says = ({ text, full, onDone }) => {
  const [n, setN] = useState(full || calm() ? text.length : 0), done = useRef(onDone); done.current = onDone;
  useEffect(() => { if (full) setN(text.length); }, [full, text]);
  useEffect(() => { if (n >= text.length) { done.current(); return undefined; } const id = setTimeout(() => setN(n + 2), 20); return () => clearTimeout(id); }, [n, text]);
  return <p><span aria-hidden="true">{text.slice(0, n)}<i>{text.slice(n)}</i></span><span className="sr-only">{text}</span></p>;
};

// The room goes dark, one thing stays lit, and a friend says what it is for. On "your turn" steps the lit thing really works.
const Walk = ({ steps, practice, onEnd, onQuit }) => {
  const navigate = useNavigate(), nav = useRef(), { panel, setPanel, taskId, setTaskId } = useWorkspace(), [i, setI] = useState(0), [spot, setSpot] = useState(null), [said, setSaid] = useState(false), [skip, setSkip] = useState(false), [typed, setTyped] = useState(false), box = useRef(), bubble = useRef(), way = useRef(1), el = useRef(null), [pos, setPos] = useState(null), step = steps[i], turn = !!step.act, now = useRef(); now.current = { panel, taskId }; nav.current = navigate;
  const go = useCallback((d) => { way.current = d; if (d > 0 && i === steps.length - 1) { onEnd(); return; } if (i + d < 0) return; play('stage', (i + d) % 4); setI(i + d); }, [i, steps.length, onEnd]), goRef = useRef(); goRef.current = go;
  // Set the scene: the right page, the right sheet open, the practice task where it should be. Then find the thing and follow it.
  useEffect(() => {
    let on = true, tries = 0, id; el.current = null; setSpot(null); setPos(null); setSaid(false); setSkip(false); setTyped(false);
    if (practice && step.world) setWorld(step.world);
    const { panel: p, taskId: t } = now.current, wants = step.panel;
    if (wants === 'create') { if (!p || (p !== 'create' && !p.create)) setPanel('create'); } else if (wants) { if (p !== wants) setPanel(wants); } else if (p) setPanel(null);
    if (step.task) { if (t !== step.task) setTaskId(step.task); } else if (t) setTaskId(null);
    if (step.path && location.pathname !== step.path) nav.current(step.path); else if (!step.task && !wants && !document.querySelector('.modal-overlay')) window.scrollTo({ top: 0, behavior: 'instant' });
    const hunt = () => {
      if (!on) return; const found = (!step.path || location.pathname === step.path) && !document.querySelector('.page .spinner-lg') && findIt(step.at);
      if (!found) { if (++tries > 45) { if (i === 0 && way.current < 0) way.current = 1; goRef.current(way.current); return; } id = setTimeout(hunt, 100); return; }
      const cover = !found.closest('.modal, .sheet') && document.querySelector('.modal-overlay .modal-close'); if (cover && tries < 40) { tries += 3; cover.click(); id = setTimeout(hunt, 160); return; } // a window the page opened itself
      el.current = found; const r = found.getBoundingClientRect(), H = high(), inPage = !!found.closest('.page'), over = !!found.closest('.modal, .sheet');
      if (inPage && (r.height > H * .4 || r.top < 76 || r.bottom > H - 60)) window.scrollTo({ top: r.height > H * .4 ? scrollY + r.top - 84 : scrollY + r.top - H / 2 + r.height / 2, behavior: 'instant' });
      if (inPage && (r.left < 0 || r.right > innerWidth)) found.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'instant' });
      if (over) found.scrollIntoView({ block: 'center', behavior: 'instant' });
      const follow = () => {
        if (!on) return; const e = el.current?.isConnected && visible(el.current) ? el.current : (el.current = findIt(step.at));
        if (e) {
          const q = e.getBoundingClientRect(), m = over && e.closest('.modal, .sheet')?.getBoundingClientRect(), V = high(), p = 7, t = Math.max(m ? Math.max(6, m.top) : inPage ? Math.max(6, document.querySelector('.topbar')?.getBoundingClientRect().bottom || 0) : 6, q.top - p), l = Math.max(6, q.left - p), w = Math.min(innerWidth - 6, q.right + p) - l, all = Math.min(q.bottom + p, V - 6) - t, h = all > V * .25 && !step.whole ? Math.min(all, Math.max(110, V - t - 345)) : all;
          setSpot(o => o && o.v === V && Math.abs(o.t - t) + Math.abs(o.l - l) + Math.abs(o.w - w) + Math.abs(o.h - h) < 1 ? o : { t, l, w, h, v: V, round: getComputedStyle(e).borderRadius }); if (step.act === 'type') setTyped(e.value?.trim().length > 1);
        } id = setTimeout(follow, 90);
      };
      id = setTimeout(follow, over ? 260 : 60);
    };
    id = setTimeout(hunt, 80); return () => { on = false; clearTimeout(id); };
  }, [i, step, practice, setPanel, setTaskId]);
  // Your turn: pressing the lit thing moves on, once the page has caught up
  useEffect(() => {
    if (step.act !== 'tap' && step.act !== 'pick') return undefined; let id, done = false;
    const hit = (e) => { const trail = e.composedPath(), at = trail.indexOf(el.current); if (done || at < 0 || (step.inner && !trail.slice(0, at).some(x => x.tagName === 'BUTTON'))) return; // the trail, because an icon may redraw itself the moment it is pressed
      done = true; const next = steps[i + 1], t0 = Date.now(); const on = () => { if (next?.path && next.path !== location.pathname && Date.now() - t0 < 1200) { id = setTimeout(on, 60); return; } goRef.current(1); }; id = setTimeout(on, 320); };
    const ev = step.act === 'pick' ? 'change' : 'click'; document.addEventListener(ev, hit, true); return () => { document.removeEventListener(ev, hit, true); clearTimeout(id); };
  }, [i, step, steps]);
  // Put the bubble where there is room, and the arrow between the two
  useLayoutEffect(() => {
    if (!spot || !bubble.current) return; const b = bubble.current, W = b.offsetWidth, H = b.offsetHeight, gap = 58, { t, l, w, h, v } = spot, cx = l + w / 2, cy = t + h / 2, clampX = (x) => Math.max(12, Math.min(innerWidth - W - 12, x)), clampY = (y) => Math.max(12, Math.min(v - H - 12, y));
    const below = v - (t + h), right = innerWidth - (l + w);
    setPos(below >= H + gap + 12 ? { x: clampX(cx - W / 2), y: t + h + gap, a: [cx, t + h + 8, 0] } : t >= H + gap + 12 ? { x: clampX(cx - W / 2), y: t - gap - H, a: [cx, t - 46, 180] } : right >= W + gap + 12 ? { x: l + w + gap, y: clampY(cy - H / 2), a: [l + w + 27, cy - 19, -90] } : l >= W + gap + 12 ? { x: l - gap - W, y: clampY(cy - H / 2), a: [l - 27, cy - 19, 90] } : below >= H + 20 ? { x: clampX(cx - W / 2), y: t + h + 12, a: null } : t >= H + 20 ? { x: clampX(cx - W / 2), y: t - H - 12, a: null } : { x: clampX(cx - W / 2), y: v - H - 12, a: null });
  }, [spot]);
  const help = () => { const e = el.current; if (!e) return; if (step.act === 'type') { write(e, step.value); setTyped(true); } else if (step.act === 'pick') write(e, e.options[e.options.length - 1].value); else (e.matches('button, a, .tcard-slot') ? e : e.querySelector('button, a'))?.click(); };
  const ready = !turn || (step.act === 'type' && typed), state = useRef(); state.current = { ready, help };
  const tap = () => { if (!spot || turn) return; if (!said) setSkip(true); else go(1); };
  useEffect(() => {
    const was = document.activeElement, k = (e) => {
      if (!box.current) return; const mine = [...box.current.querySelectorAll('button')], field = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName), lit = el.current && steps[i].act ? (el.current.matches('button, a, input, textarea, select, [tabindex]') ? [el.current] : [...el.current.querySelectorAll('button, a, input')]) : [];
      if (e.key === 'Tab') { const f = [...lit, ...mine], at = f.indexOf(document.activeElement); e.preventDefault(); e.stopPropagation(); f[(at + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus(); return; }
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onQuit(); return; }
      if (field) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (state.current.ready) goRef.current(1); } return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); if (state.current.ready) goRef.current(1); else state.current.help(); } if (e.key === 'ArrowLeft') { e.preventDefault(); goRef.current(-1); } e.stopPropagation();
    };
    document.addEventListener('keydown', k, true); return () => { document.removeEventListener('keydown', k, true); was?.isConnected && was.focus?.({ preventScroll: true }); };
  }, [onQuit, steps, i]);
  const placed = !!pos; useEffect(() => { if (!placed) return; if (step.act === 'type') el.current?.focus({ preventScroll: true }); else box.current?.querySelector('.tour-next')?.focus({ preventScroll: true }); }, [placed, i, step]);
  const stop = (f) => (e) => { e.stopPropagation(); f(e); };
  return <div className={`tour ${turn && spot ? 'turn' : ''}`} role="dialog" aria-modal={turn ? undefined : true} aria-label="Tutorial" ref={box} onClick={tap}>
    {turn && spot && [[0, 0, '100%', spot.t], [0, spot.t + spot.h, '100%', '100vh'], [0, spot.t, spot.l, spot.h], [spot.l + spot.w, spot.t, '100%', spot.h]].map(([left, top, width, height], n) => <span key={n} className="tour-wall" style={{ left, top, width, height }}/>)}
    <div className={`tour-hole ${spot ? '' : 'closed'}`} style={spot ? { top: spot.t, left: spot.l, width: spot.w, height: spot.h, borderRadius: spot.round === '0px' ? 12 : spot.round } : undefined}><i/></div>
    {pos?.a && <svg key={`a${i}`} className="tour-arrow" viewBox="0 0 40 40" style={{ left: pos.a[0] - 20, top: pos.a[1], '--r': `${pos.a[2]}deg` }} aria-hidden="true"><path d="M20 37V8M7 20L20 6l13 14"/></svg>}
    {!spot && <button className="tour-quit" onClick={stop(onQuit)}><X size={18}/> Stop</button>}
    {spot && <div className="tour-say" ref={bubble} key={i} style={pos ? { left: pos.x, top: pos.y } : { visibility: 'hidden' }} onClick={stop(() => { if (!said) setSkip(true); })}>
      <span className="tour-pal"><Pal who={step.who} mood={said ? 'happy' : 'cheer'} size={92}/></span><div className="tour-words"><small>{PALS[step.who]}</small>{turn && <small className="tour-turn">Your turn</small>}{practice && !turn && <small className="tour-soft">Practice</small>}<h2>{step.title}</h2><Says text={step.text} full={skip} onDone={() => setSaid(true)}/></div>
      <div className="tour-bar" role="img" aria-label={`Step ${i + 1} of ${steps.length}`}><i style={{ transform: `scaleX(${(i + 1) / steps.length})` }}/></div>
      <footer><button className="tour-skip" data-quiet onClick={stop(onQuit)}>Stop</button><span className="tour-count" aria-hidden="true">{i + 1} of {steps.length}</span>{i > 0 && <button className="tour-back" data-quiet onClick={stop(() => go(-1))} aria-label="Back"><ChevronLeft size={20}/></button>}
        {ready ? <button className="tour-next" data-quiet onClick={stop(() => go(1))}>{i === steps.length - 1 ? 'Finish' : 'Next'} <ArrowRight size={17}/></button> : <button className="tour-next help" data-quiet onClick={stop(help)}>{step.help || (step.act === 'type' ? 'Type it for me' : 'Do it for me')}</button>}</footer></div>}</div>;
};

// Start page: the chapters for this kind of person, ticked off as they go
const Pick = ({ user, levels, done, over, onGo, onClose }) => {
  const box = useRef(), next = levels.find(l => !done?.[l.id]), n = levels.filter(l => done?.[l.id]).length;
  useEffect(() => { const was = document.activeElement; (box.current?.querySelector('.tour-level.next') || box.current?.querySelector('.tour-level'))?.focus(); const k = (e) => { if (e.key === 'Escape') onClose(); }; document.addEventListener('keydown', k); return () => { document.removeEventListener('keydown', k); was?.focus?.(); }; }, [onClose]);
  return <div className="tour" role="dialog" aria-modal="true" aria-label="Tutorial" ref={box} onClick={e => e.target === e.currentTarget && onClose()}><div className="tour-hole closed"/>
    {over && <div className="tour-paper" aria-hidden="true">{Array.from({ length: 26 }, (_, i) => <i key={i} style={{ '--x': `${(i * 37) % 100}vw`, '--d': `${(i % 9) * .13}s`, '--s': `${i * 47 % 360}deg` }}/>)}</div>}
    <div className="tour-start"><div className="tour-crew"><Pal who="lens" size={70} mood={over ? 'cheer' : 'happy'}/><Pal who="clap" size={100} mood="cheer"/><Pal who="ping" size={70} mood={over ? 'cheer' : 'happy'}/><Pal who="tick" size={70} mood={over ? 'cheer' : 'happy'}/></div>
      <small className="tour-portal">{PORTAL[user.role] || PORTAL.professional}</small><h2>{over ? next ? 'Nicely done!' : 'You know Filmelo now' : n ? 'What next?' : `Hi ${user.name.split(' ')[0]}! Want a look around?`}</h2><p>{over && !next ? 'Press the ? on top whenever you want us back.' : n ? `${n} of ${levels.length} done. Do the next one now, or later.` : 'Short chapters, one thing at a time. In some you try it yourself, on a practice video.'}</p>
      {levels.map((l, i) => <button key={l.id} className={`tour-level ${done?.[l.id] ? 'done' : ''} ${l === next ? 'next' : ''}`} onClick={() => onGo(l)}><b>{done?.[l.id] ? <Check size={22} strokeWidth={3.4}/> : i + 1}</b><span>{l.title}<small>{l.note}</small></span><em>{l.min} min</em></button>)}
      <button className="tour-later" onClick={onClose}>{over && !next ? 'Done' : 'Not now'}</button></div></div>;
};

export const Tour = () => {
  const { user } = useAuth(), feed = useFeed(), { setPanel, setTaskId } = useWorkspace(), go = useNavigate(), nav = useRef(), base = homePath(user.role), levels = levelsFor(user), [mode, setMode] = useState(null), [done, setDone] = useState(read), level = mode?.level, steps = useMemo(() => level ? level.steps(base, feed) : [], [level, feed, base]);
  useEffect(() => {
    // Opened from the menu, or started by the opening film when the tutorial is switched on for this person
    const open = (e) => { setPanel(null); setTaskId(null); setDone(read()); if (e?.detail?.first) first.current(); else setMode({ pick: true }); }; window.addEventListener('fm:tour', open);
    return () => window.removeEventListener('fm:tour', open);
  }, [setPanel, setTaskId]);
  const first = useRef(); first.current = () => start(levels[0]);
  nav.current = go; useEffect(() => endPractice, []);
  const leave = useCallback(() => { setPanel(null); setTaskId(null); endPractice(); nav.current(base); }, [setPanel, setTaskId, base]);
  const close = useCallback(() => { save({ seen: 1 }); if (level) leave(); setMode(null); }, [level, leave]), end = useCallback(() => { save({ [level?.id]: 1 }); setDone(read()); play('done', 2); leave(); setMode({ pick: true, over: true }); }, [level, leave]);
  // An empty portal has nothing to point at, so it borrows the practice brand for every chapter
  const start = async (l) => { play('whoosh'); const empty = !l.practice && user.role !== 'client' && !(await api.get('/brands').catch(() => [1])).some(b => b === 1 || b.active), practice = l.practice || empty; if (practice) startPractice(user); if (empty) setWorld({ task: 'in_progress', file: true, maya: user.role === 'admin' }); setMode({ level: l, practice }); };
  if (!mode) return null;
  return createPortal(mode.pick ? <Pick user={user} levels={levels} done={done} over={mode.over} onClose={close} onGo={start}/> : <Walk key={level.id} steps={steps} practice={mode.practice} onEnd={end} onQuit={close}/>, document.body);
};
