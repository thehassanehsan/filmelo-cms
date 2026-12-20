import { useSearchParams } from 'react-router-dom';
import { ChevronDown, Videos } from '../lib/icons';
import { useFeed } from '../lib/look';
import { FeedPosted } from './feed/FeedPosted';
import { useGet } from '../lib/useGet';
import { prettyDay, today } from '../lib/tasks';
import { many } from '../lib/worldData';
import { BrandFace } from '../components/BrandFace';
import { Library } from '../components/Library';
import { Spinner } from '../components/ui';

const ago = (day) => { if (!day) return 'Nothing posted yet'; const n = Math.round((Date.parse(today()) - Date.parse(day)) / 864e5); return n <= 0 ? 'Last post today' : n === 1 ? 'Last post yesterday' : n < 15 ? `Last post ${n} days ago` : `Last post ${prettyDay(day, { day: 'numeric', month: 'short' })}`; };

// Pick a brand, see what it posted. Nothing else on the page.
export const PostedPage = () => useFeed() ? <FeedPosted/> : <ClassicPosted/>;
const ClassicPosted = () => {
  const [params, setParams] = useSearchParams(), brand = params.get('brand'), got = useGet(['/brands', '/brands/progress']);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const of = (b) => got[1].find(m => m.brand_id === b.id), list = got[0].filter(b => of(b)).sort((a, b) => !!of(b).last - !!of(a).last || b.active - a.active || String(of(b).last).localeCompare(String(of(a).last)) || a.name.localeCompare(b.name)), b = list.find(x => x.id === brand), all = brand === 'all';
  const go = (id) => { setParams(id ? { brand: id } : {}); window.scrollTo(0, 0); };
  if (!b && !all) return <div className="whose"><h2>Whose videos?</h2><div>{list.map(x => <button key={x.id} style={{ '--b': x.color || 'var(--text4)' }} onClick={() => go(x.id)}><BrandFace brand={x} size={64}/><span><b>{x.name}</b><small>{ago(of(x).last)}</small></span><em><strong>{of(x).videos}</strong> {of(x).videos === 1 ? 'video' : 'videos'}<br/>this month</em></button>)}
    <button onClick={() => go('all')}><span className="whose-all"><Videos size={34}/></span><span><b>All brands</b><small>{many(got[1].reduce((n, m) => n + m.videos, 0), 'video')} this month</small></span></button></div></div>;
  return <div className="whose one"><button className="whose-now" onClick={() => go(null)} aria-label="Choose another brand">{b ? <BrandFace brand={b} size={64}/> : <span className="whose-all"><Videos size={34}/></span>}<span><h2>{b ? b.name : 'All brands'}</h2><small>{b ? ago(of(b).last) : 'Everything that went out'}</small></span><i>Change <ChevronDown size={17}/></i></button>
    <div className="whose-body"><Library key={brand} brand={b?.id}/></div></div>;
};
