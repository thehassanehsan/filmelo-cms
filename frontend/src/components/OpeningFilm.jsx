import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { api, serverAt } from '../utils/api';
import { hush } from '../lib/music';
import { Volume, X } from '../lib/icons';

// The opening film, once (and again whenever an admin switches it back on). Then the tutorial, if it's switched on.
const SRC = (f) => f.built ? `/intro/${f.built}.mp4` : `${serverAt}/films/${f.id}/file`;
const POSTER = (f) => f.built ? `/intro/${f.built}.jpg` : undefined;
const seen = (what) => api.post('/auth/seen', { what }).catch(() => {});
export const startTutorial = () => { seen('tour'); window.dispatchEvent(new CustomEvent('fm:tour', { detail: { first: true } })); };

export const OpeningFilm = ({ user }) => {
  const [film, setFilm] = useState(null), [quiet, setQuiet] = useState(false), v = useRef(), done = useRef(false);
  useEffect(() => {
    let on = true;
    if (user.film_next) api.get('/films/mine').then(r => { if (!on) return; if (r.film) setFilm(r.film); else { seen('film'); user.film_next = false; if (user.tour_next) setTimeout(startTutorial, 1200); } }).catch(() => {});
    else if (user.tour_next) setTimeout(() => on && startTutorial(), 1600);
    return () => { on = false; };
  }, [user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!film) return undefined; hush(true); const a = v.current;
    a.play().catch(() => { a.muted = true; setQuiet(true); a.play().catch(() => {}); }); // browsers often refuse sound before the first tap
    const key = (e) => { if (e.key === 'Escape') end(); }; document.addEventListener('keydown', key);
    return () => { hush(false); document.removeEventListener('keydown', key); };
  }, [film]); // eslint-disable-line react-hooks/exhaustive-deps
  const end = () => { if (done.current) return; done.current = true; seen('film'); user.film_next = false; setFilm(null); if (user.tour_next) { user.tour_next = false; setTimeout(startTutorial, 500); } };
  if (!film) return null;
  return createPortal(<div className="film" role="dialog" aria-modal="true" aria-label="Welcome to Filmelo">
    <video ref={v} src={SRC(film)} poster={POSTER(film)} playsInline preload="auto" onEnded={end} onError={end}/>
    <div className="film-keys">{quiet && <button className="film-btn" onClick={() => { v.current.muted = false; v.current.currentTime = Math.max(0, v.current.currentTime - .3); setQuiet(false); }}><Volume size={20}/> Sound on</button>}
      <button className="film-btn skip" onClick={end} autoFocus>Skip <X size={18}/></button></div>
  </div>, document.body);
};
