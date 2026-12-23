import { useMemo } from 'react';
import { big } from './PostLine';
import { Poster } from './feed/Poster';
import { Roll } from './ui';
import { useGet } from '../lib/useGet';

const first = (p) => String(p.caption || '').split('\n').map(x => x.trim()).find(Boolean) || p.type;
// The show: everything the team made lately, drifting past. Hidden clients are never on it, so it's safe to have on a big screen.
export const Wall = ({ brands, month, children }) => {
  const got = useGet(['/posts']), open = useMemo(() => brands.filter(b => !b.is_private && b.active), [brands]);
  const tiles = useMemo(() => {
    if (!open.length) return [];
    const of = (id) => open.find(b => b.id === id), posts = (got?.[0].posts || []).filter(p => of(p.brand_id)).slice(0, 27).map(p => ({ key: p.id, brand: of(p.brand_id), title: first(p).slice(0, 60), src: p.picture }));
    const names = month.flatMap(m => of(m.brand_id) ? (m.list || []).map(t => ({ key: t.id, brand: of(m.brand_id), title: t.title })) : []), faces = open.map(b => ({ key: b.id, brand: b, title: b.name }));
    const all = [...posts, ...(posts.length < 18 ? [...names, ...faces] : [])].slice(0, 27); while (all.length < 18) all.push(...all.map(t => ({ ...t, key: t.key + all.length })).slice(0, 18 - all.length)); return all;
  }, [got, open, month]);
  const out = month.reduce((n, m) => n + (open.some(b => b.id === m.brand_id) ? m.videos : 0), 0), views = open.reduce((n, b) => n + (b.posted?.views || 0), 0), row = (i) => tiles.filter((_, k) => k % 3 === i);
  return <header className="wall"><div className="wall-film" aria-hidden="true">{[0, 1, 2].map(i => <div key={i} className="wall-row">{[0, 1].map(k => <span key={k}>{row(i).map(t => <i key={t.key}><Poster small brand={t.brand} title={t.title} seed={t.key} src={t.src}/></i>)}</span>)}</div>)}</div>
    <div className="wall-say">{children}{out > 0 && <dl><div><dd><Roll value={out}/></dd><dt>{out === 1 ? 'video' : 'videos'} out this month</dt></div>{views > 0 && <div><dd><Roll value={big(views)}/></dd><dt>views</dt></div>}</dl>}</div></header>;
};
