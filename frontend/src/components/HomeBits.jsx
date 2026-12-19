import { useState } from 'react';
import { Link } from 'react-router-dom';
import { prettyDay, today } from '../lib/tasks';
import { BrandBar, barWords } from './BrandBar';
import { BrandFace } from './BrandFace';

// How far each brand is this month: a name, a bar and a number
export const BrandProgress = ({ month, brands, base }) => {
  const [more, setMore] = useState(false), rows = month.filter(p => p.active).map(p => ({ ...p, brand: brands.find(b => b.id === p.brand_id) })).filter(p => p.brand).sort((a, b) => !!b.total - !!a.total || a.edited / (a.total || 1) - b.edited / (b.total || 1) || a.brand.name.localeCompare(b.brand.name));
  if (!rows.length) return null;
  const N = 12;
  return <section className="month-box" aria-label="Brand progress"><header><h2>{prettyDay(today(), { month: 'long' })} videos</h2><p><span className="key ed"/>edited <span className="key out"/>posted</p></header>
    <div className="month-rows">{(more ? rows : rows.slice(0, N)).map(p => <Link key={p.brand_id} to={`${base}/brands/${p.brand_id}`} title={barWords(p)}><BrandFace brand={p.brand} size={40}/><span><b>{p.brand.name}</b><BrandBar p={p}/></span><em>{p.total ? `${p.edited}/${p.total}` : 'None'}</em></Link>)}</div>
    {rows.length > N && <button className="few-more" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show ${rows.length - N} more`}</button>}</section>;
};
