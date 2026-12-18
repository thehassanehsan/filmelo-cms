import { useState } from 'react';
import { artFor, artUrl } from '../lib/art';

// A brand's Instagram picture, or its 3D object when there is none
export const BrandFace = ({ brand, size = 44 }) => {
  const [bad, setBad] = useState(false);
  const own = brand.picture && !bad;
  return <span className={`brand-face ${own ? 'own' : ''}`} style={{ '--s': `${size}px`, '--c': brand.color || undefined }} aria-hidden="true">
    <img src={own ? brand.picture : artUrl(artFor(brand), size < 120)} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => own && setBad(true)}/></span>;
};
export const Ring = ({ value, total, size = 46, children }) => {
  const r = size / 2 - 4, c = 2 * Math.PI * r, p = total ? Math.min(1, value / total) : 0;
  return <span className={`ring ${p >= 1 ? 'full' : ''}`} style={{ width: size, height: size }}><svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true"><circle cx={size / 2} cy={size / 2} r={r}/><circle cx={size / 2} cy={size / 2} r={r} className="on" strokeDasharray={c} strokeDashoffset={c * (1 - p)}/></svg><b>{children ?? `${value}/${total}`}</b></span>;
};
// Progress with a tick showing where it should be today
export const Pace = ({ value, pace, label, over }) => <div className={`pace ${over ? 'over' : ''}`} role="img" aria-label={label}><i style={{ width: `${Math.max(0, Math.min(100, value * 100))}%` }}/>{pace != null && <em style={{ left: `${pace * 100}%` }}/>}</div>;
