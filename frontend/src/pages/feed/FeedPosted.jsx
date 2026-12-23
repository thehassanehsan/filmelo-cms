import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Play, Videos } from '../../lib/icons';
import { toDate } from '../../lib/tasks';
import { useGet } from '../../lib/useGet';
import { BrandFace } from '../../components/BrandFace';
import { PostSheet, big } from '../../components/PostLine';
import { PostedLists } from '../../components/PostedLists';
import { Poster } from '../../components/feed/Poster';
import { Spinner } from '../../components/ui';

// One month of posts at a time, three in a row
export const PostedGrid = ({ b, brands }) => {
  const [month, setMonth] = useState(''), [open, setOpen] = useState(null), got = useGet([`/posts?${new URLSearchParams({ ...(b && { brand: b.id }), ...(month && { month }) })}`]);
  if (!got) return <div className="center-pad"><Spinner/></div>;
  const d = got[0], at = d.months.findIndex(m => m.month === d.month), older = d.months[at + 1], newer = d.months[at - 1], n = d.posts.filter(p => /reel|video/i.test(p.type)).length;
  if (!d.months.length) return <p className="ig-none">Nothing has gone out yet.</p>;
  return <><div className="ig-month"><button className="ig-icon" disabled={!older} onClick={() => setMonth(older.month)} aria-label="Earlier month"><ChevronLeft size={24}/></button><h3>{toDate(`${d.month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}<small>{n} {n === 1 ? 'video' : 'videos'}, {d.posts.length} posts</small></h3><button className="ig-icon" disabled={!newer} onClick={() => setMonth(newer.month)} aria-label="Later month"><ChevronRight size={24}/></button></div>
    <div className="ig-grid">{d.posts.map(p => { const text = String(p.caption || p.type).split('\n').find(s => s.trim()) || p.type; const own = b || brands?.find(x => x.id === p.brand_id); return <button key={p.id} onClick={() => setOpen(p)} aria-label={text}><Poster small brand={own} title={text} seed={p.id} src={p.picture}/>{p.stats?.views > 0 && <i><Play size={14}/> {big(p.stats.views)}</i>}</button>; })}</div>{open && <PostSheet p={open} brand={b || brands?.find(x => x.id === open.brand_id)} onClose={() => setOpen(null)}/>}</>;
};

// Everything that went out. Tap a brand on top to see only that one.
export const FeedPosted = () => {
  const [params, setParams] = useSearchParams(), got = useGet(['/brands', '/brands/progress']), at = params.get('brand') || 'all';
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const of = (b) => got[1].find(m => m.brand_id === b.id), list = got[0].filter(b => of(b)?.last).sort((a, b) => String(of(b).last).localeCompare(String(of(a).last))), b = list.find(x => x.id === at), go = (id) => setParams(id ? { brand: id } : {}, { replace: true });
  return <div className="ig-posted"><nav className="stories" aria-label="Whose videos"><button aria-pressed={!b} onClick={() => go(null)}><span className={`story-ring ${b ? 'seen' : ''}`}><i><Videos size={28}/></i></span><small>All brands</small></button>{list.map(x => <button key={x.id} aria-pressed={b?.id === x.id} onClick={() => go(x.id)}><span className={`story-ring ${b?.id === x.id ? '' : 'seen'}`}><BrandFace brand={x} size={62}/></span><small>{x.name}</small></button>)}</nav>{b ? <PostedGrid key={b.id} b={b} brands={got[0]}/> : <PostedLists brands={got[0]} onBrand={go}/>}</div>;
};
