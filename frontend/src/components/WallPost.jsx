import { useState } from 'react';
import { Play } from '../lib/icons';
import { timeAgo } from './ui';

export const big = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : Number(n || 0).toLocaleString('en-US');
// One Instagram post. Its picture can expire, so there is always something behind it.
export const WallPost = ({ p }) => {
  const [bad, setBad] = useState(false);
  return <a className="wall-post" href={p.url || undefined} target="_blank" style={p.color ? { '--c': p.color } : undefined} rel="noopener noreferrer">
    {p.picture && !bad ? <img src={p.picture} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/> : <span className="wall-blank"><Play size={30}/></span>}
    <span className="wall-type">{p.type || 'Post'}</span>{p.brand && <span className="wall-brand">{p.brand}</span>}<span className="wall-text"><b>{p.views ? `${big(p.views)} views` : timeAgo(p.at)}</b>{p.caption || 'No caption'}</span></a>;
};

