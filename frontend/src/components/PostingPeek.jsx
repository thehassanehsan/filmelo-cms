import { Link } from 'react-router-dom';
import { useGet } from '../lib/useGet';
import { addDays, prettyDay, today } from '../lib/tasks';
import { doneCount } from '../lib/posting';
import { ArrowRight } from '../lib/icons';
import { BrandFace, Ring } from './BrandFace';
import { plural } from './ui';

// The next posting day, on the Today page
export const PostingPeek = ({ base }) => {
  const now = today(), d = useGet([`/posting?from=${now}&days=7`, '/brands']);
  if (!d) return null;
  const [{ slots, checklist }, brands] = d, live = slots.filter(s => s.status !== 'skipped' && brands.some(b => b.id === s.brand_id));
  const day = live.filter(s => s.planned)[0]?.date;
  if (!day) return null;
  const list = live.filter(s => s.date === day), full = list.filter(s => doneCount(s, checklist) === checklist.length).length;
  return (
    <Link to={`${base}/posting`} className="card posting-peek">
      <Ring value={full} total={list.length} size={64}/>
      <div><h2>{day === now ? 'Posting day' : day === addDays(now, 1) ? 'Posting tomorrow' : `Posting ${prettyDay(day, { weekday: 'long' })}`}</h2><p>{plural(list.length, 'brand')}{day === now ? `, ${list.length - full} to finish` : ''}</p></div>
      <span className="faces">{list.slice(0, 6).map(s => <BrandFace key={s.brand_id} brand={brands.find(b => b.id === s.brand_id)} size={40}/>)}</span><ArrowRight size={18}/>
    </Link>
  );
};
