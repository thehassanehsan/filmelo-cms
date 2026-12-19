import { useState } from 'react';
import { artFor, artUrl } from '../../lib/art';
import { onColor } from '../../lib/color';

const hash = (s) => [...String(s)].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
// The real picture when there is one. Otherwise a poster in the brand's own colour, with the title as the picture.
export const Poster = ({ brand, title, tag, seed, src, small }) => {
  const [bad, setBad] = useState(false), c = brand?.color || '#7443F0', h = hash(seed || title);
  return <span className={`poster p${h % 4} ${small ? 'small' : ''}`} style={{ '--c': c, '--on-c': onColor(c) }}>
    {src && !bad ? <img className="poster-real" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/> : <><img className="poster-art" src={artUrl(artFor(brand || {}))} alt="" loading="lazy" draggable="false"/><b>{title}</b></>}
    {tag && <em>{tag}</em>}</span>;
};
