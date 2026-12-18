import { useEffect, useState } from 'react';

// Letter-mask opening: the camera flies through the "o" of Filmelo into the workspace.
// Plays once after signing in, never blocks a tap.
export const Intro = () => {
  const [show, setShow] = useState(() => {
    try { const s = sessionStorage.getItem('fm_intro'); sessionStorage.removeItem('fm_intro'); return !!s && !matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; }
  });
  useEffect(() => { if (show) { const id = setTimeout(() => setShow(false), 2300); return () => clearTimeout(id); } }, [show]);
  if (!show) return null;
  return (
    <div className="intro" aria-hidden="true">
      <svg viewBox="-500 -500 1000 1000" preserveAspectRatio="xMidYMid slice">
        <defs><mask id="hole"><rect x="-4000" y="-4000" width="8000" height="8000" fill="#fff"/><circle r="27" fill="#000"/></mask></defs>
        <g className="intro-cam">
          <rect x="-4000" y="-4000" width="8000" height="8000" fill="#052226" mask="url(#hole)"/>
          <text x="-48" y="42" textAnchor="end" className="intro-word">Filmel</text>
          <circle r="36" fill="none" stroke="#D4E800" strokeWidth="19" className="intro-o"/>
        </g>
      </svg>
    </div>
  );
};
