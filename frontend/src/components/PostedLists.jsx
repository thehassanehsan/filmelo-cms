import { useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from '../lib/icons';
import { prettyDay, toDate } from '../lib/tasks';
import { onColor } from '../lib/color';
import { useGet } from '../lib/useGet';
import { BrandFace } from './BrandFace';
import { PostSheet } from './PostLine';
import { Spinner } from './ui';

const N = 4, video = (p) => /reel|video/i.test(p.type) || p.id.startsWith('tick-'), first = (p) => String(p.caption || '').split('\n').map(x => x.trim()).find(Boolean) || (p.id.startsWith('tick-') ? 'Marked as posted' : 'No caption');
const Brand = ({ b, list, onOpen, onAll }) => {
  const [more, setMore] = useState(false), vids = list.filter(video), rest = list.length - vids.length, show = vids.length ? vids : list;
  return <section className="gone-brand" aria-label={b.name} style={{ '--b': b.color || '#3A4254', '--on-b': onColor(b.color || '#3A4254') }}><header><BrandFace brand={b} size={48}/><span><h3>{b.name}</h3><small>{vids.length} {vids.length === 1 ? 'video' : 'videos'}{rest > 0 && `, ${rest} other ${rest === 1 ? 'post' : 'posts'}`}</small></span><button onClick={onAll} aria-label={`Everything ${b.name} posted`}><ArrowRight size={20}/></button></header>
    <ul>{(more ? show : show.slice(0, N)).map(p => <li key={p.id}><button disabled={p.id.startsWith('tick-')} onClick={() => onOpen(p)}><time dateTime={p.day}>{prettyDay(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}</time><span>{first(p)}</span></button></li>)}</ul>
    {show.length > N && <button className="few-more" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show ${show.length - N} more`}</button>}</section>;
};
export const PostedLists = ({ brands, onBrand }) => {
  const [month, setMonth] = useState(''), [open, setOpen] = useState(null), got = useGet([`/posts${month ? `?month=${month}` : ''}`]);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const d = got[0], at = d.months.findIndex(m => m.month === d.month), older = d.months[at + 1], newer = d.months[at - 1], posts = [...d.posts, ...(d.ticked || [])].sort((a, b) => b.day.localeCompare(a.day)), of = (b) => posts.filter(p => p.brand_id === b.id);
  const list = brands.filter(b => of(b).length).sort((a, b) => a.name.localeCompare(b.name)), none = brands.filter(b => b.active && !of(b).length);
  if (!d.month) return <div className="card"><p>Nothing has gone out yet. Posts appear here by themselves once they are on Instagram.</p></div>;
  return <div className="gone"><div className="wk-top"><h2>{toDate(`${d.month}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2><div className="week-go"><button disabled={!older} onClick={() => setMonth(older.month)} aria-label="Earlier month"><ChevronLeft size={20}/></button><button disabled={!newer} onClick={() => setMonth(newer.month)} aria-label="Later month"><ChevronRight size={20}/></button></div></div>
    <div className="gone-brands">{list.map(b => <Brand key={b.id + d.month} b={b} list={of(b)} onOpen={setOpen} onAll={() => onBrand(b.id)}/>)}</div>
    {none.length > 0 && <p className="flow-none"><b>Nothing posted this month:</b> {none.map(b => b.name).join(', ')}</p>}
    {open && <PostSheet p={open} brand={brands.find(b => b.id === open.brand_id)} onClose={() => setOpen(null)}/>}</div>;
};
