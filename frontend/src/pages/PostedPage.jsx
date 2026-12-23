import { useSearchParams } from 'react-router-dom';
import { ChevronLeft } from '../lib/icons';
import { useFeed } from '../lib/look';
import { FeedPosted } from './feed/FeedPosted';
import { useGet } from '../lib/useGet';
import { BrandFace } from '../components/BrandFace';
import { Library } from '../components/Library';
import { PostedLists } from '../components/PostedLists';
import { Spinner } from '../components/ui';

// Every brand with what it posted and when. Press one for everything it ever posted.
export const PostedPage = () => useFeed() ? <FeedPosted/> : <ClassicPosted/>;
const ClassicPosted = () => {
  const [params, setParams] = useSearchParams(), got = useGet(['/brands']);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const b = got[0].find(x => x.id === params.get('brand')), go = (id) => { setParams(id ? { brand: id } : {}); window.scrollTo(0, 0); };
  if (!b) return <div className="whose"><PostedLists brands={got[0]} onBrand={go}/></div>;
  return <div className="whose one"><button className="whose-back" onClick={() => go(null)}><ChevronLeft size={20}/> All brands</button><div className="whose-now"><BrandFace brand={b} size={64}/><span><h2>{b.name}</h2><small>Everything that went out</small></span></div>
    <div className="whose-body"><Library key={b.id} brand={b.id}/></div></div>;
};
