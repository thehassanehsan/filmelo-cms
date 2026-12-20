import { useEffect, useRef, useState } from 'react';
import { MusicNotes, Pause2, Play2, SkipBack, SkipForward, Volume } from '../lib/icons';
import { choose, next, prev, setOn, setVol, useMusic } from '../lib/music';

const Controls = ({ list }) => {
  const m = useMusic(), t = m.tracks[m.at];
  return <div className="music" data-quiet><b className="music-now">{t?.title}</b>
    <div className="music-keys"><button type="button" onClick={prev} aria-label="Previous song"><SkipBack size={21}/></button><button type="button" className="main" onClick={() => setOn(!m.on)} aria-label={m.on ? 'Turn music off' : 'Turn music on'}>{m.on ? <Pause2 size={25}/> : <Play2 size={25}/>}</button><button type="button" onClick={next} aria-label="Next song"><SkipForward size={21}/></button></div>
    <label className="music-vol"><Volume size={20}/><input type="range" min="0" max="100" value={Math.round(m.vol * 100)} onChange={e => setVol(e.target.value / 100)} aria-label="Your music volume" style={{ '--v': `${m.vol * 100}%` }}/></label>
    {list && m.tracks.length > 1 && <div className="music-list">{m.tracks.map((x, i) => <button type="button" key={x.id} aria-pressed={i === m.at} onClick={() => choose(x.id)}>{x.title}</button>)}</div>}</div>;
};
// In the menu and in Settings
export const MusicRow = () => { const m = useMusic(); return !m.tracks.length ? null : <div className="music-row"><MusicNotes size={22}/><div><b>Music</b><Controls/></div></div>; };
// On top, for computers and the sign-in page
export const MusicButton = ({ always }) => {
  const m = useMusic(), [open, setOpen] = useState(false), box = useRef();
  useEffect(() => { if (!open) return undefined; const out = (e) => { if (e.key ? e.key === 'Escape' : !box.current?.contains(e.target)) setOpen(false); }; document.addEventListener('mousedown', out); document.addEventListener('keydown', out); return () => { document.removeEventListener('mousedown', out); document.removeEventListener('keydown', out); }; }, [open]);
  if (!m.tracks.length) return null;
  return <div className={`music-top ${always ? 'always' : ''}`} ref={box}><button type="button" className={`topbar-icon-btn ${m.playing ? 'on' : ''}`} onClick={() => setOpen(!open)} aria-expanded={open} aria-label={`Music, ${m.on ? 'on' : 'off'}`}>{m.playing ? <span className="music-bars" aria-hidden="true"><i/><i/><i/></span> : <MusicNotes size={21}/>}</button>{open && <div className="music-pop"><Controls list/></div>}</div>;
};
