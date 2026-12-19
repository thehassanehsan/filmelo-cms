import { useRef, useState } from 'react';
import { Check } from '../lib/icons';
import { PALETTE, fromHsv, isHex, onColor, toHsv } from '../lib/color';

// Ready colours first, then the whole wheel
export const ColorWheel = ({ value, onChange }) => {
  const start = isHex(value) ? value : '#7C4DF2', [hsv, setHsv] = useState(() => toHsv(start)), [text, setText] = useState(start.toUpperCase()), disc = useRef(), dimmed = useRef(false);
  const put = (next) => { const hex = fromHsv(next); setHsv(next); setText(hex); onChange(hex); };
  const pick = (hex) => { setHsv(toHsv(hex)); setText(hex.toUpperCase()); onChange(hex.toUpperCase()); };
  const at = (e) => { const r = disc.current.getBoundingClientRect(), x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; put({ h: (Math.atan2(y, x) * 180 / Math.PI + 450) % 360, s: Math.min(1, Math.hypot(x, y)), v: dimmed.current ? hsv.v : 1 }); };
  const keys = (e) => { const m = { ArrowLeft: [-6, 0], ArrowRight: [6, 0], ArrowUp: [0, .05], ArrowDown: [0, -.05] }[e.key]; if (!m) return; e.preventDefault(); put({ ...hsv, h: (hsv.h + m[0] + 360) % 360, s: Math.max(0, Math.min(1, hsv.s + m[1])) }); };
  const a = (hsv.h - 90) * Math.PI / 180, now = fromHsv(hsv);
  return <div className="wheel-box">
    <div className="swatches" role="group" aria-label="Ready colours">{PALETTE.map(c => <button type="button" key={c} style={{ '--k': c, color: onColor(c) }} aria-label={`Colour ${c}`} aria-pressed={now === c} onClick={() => pick(c)}>{now === c && <Check size={18} strokeWidth={3}/>}</button>)}</div>
    <div className="wheel-row">
      <div ref={disc} className="wheel" data-quiet role="slider" tabIndex={0} aria-label="Colour wheel" aria-valuemin={0} aria-valuemax={360} aria-valuenow={Math.round(hsv.h)} aria-valuetext={now} onKeyDown={keys}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); at(e); }} onPointerMove={e => e.currentTarget.hasPointerCapture(e.pointerId) && at(e)}>
        <i style={{ left: `${50 + Math.cos(a) * hsv.s * 50}%`, top: `${50 + Math.sin(a) * hsv.s * 50}%`, background: now }}/></div>
      <div className="wheel-side"><label>Light or dark<input type="range" min="0.15" max="1" step="0.01" value={hsv.v} onChange={e => { dimmed.current = true; put({ ...hsv, v: Number(e.target.value) }); }} style={{ '--from': fromHsv({ ...hsv, v: .15 }), '--to': fromHsv({ ...hsv, v: 1 }) }}/></label>
        <label>Colour code<input className="form-input" value={text} maxLength={7} spellCheck={false} onChange={e => { const v = e.target.value.startsWith('#') ? e.target.value : `#${e.target.value}`; setText(v); if (isHex(v)) pick(v); }}/></label></div>
    </div></div>;
};
