import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Search } from '../lib/icons';
import { useGet } from '../lib/useGet';
import { toDate } from '../lib/tasks';
import { many } from '../lib/worldData';
import { Few } from '../components/Fold';
import { BrandFace } from '../components/BrandFace';
import { PostLine, big } from '../components/PostLine';
import { Spinner } from '../components/ui';

const KINDS = [['All', () => true], ['Reels', t => /reel|video/i.test(t)], ['Carousels', t => /carousel/i.test(t)], ['Designs', t => !/reel|video|carousel/i.test(t)]];
const named = (m) => toDate(`${m}-01`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
const daysIn = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5)), 0).getDate();

// The library: every post that went out, for every brand, month by month
export const PostedPage = () => {
  const [params, setParams] = useSearchParams(), brand = params.get('brand') || '', month = params.get('month') || '';
  const [typed, setTyped] = useState(''), [q, setQ] = useState(''), [kind, setKind] = useState('All'), [day, setDay] = useState(null), [best, setBest] = useState(false);
  useEffect(() => { const id = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(id); }, [typed]);
  const got = useGet([`/posts?${new URLSearchParams({ ...(brand && { brand }), ...(month && { month }), ...(q && { q }) })}`]);
  const [last, setLast] = useState(null); useEffect(() => { if (got) setLast(got[0]); }, [got]);
  const d = got?.[0] || last;
  if (!d) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const go = (next) => { setDay(null); const p = new URLSearchParams(params); for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k); setParams(p, { replace: true }); };
  const of = (id) => d.brands.find(b => b.id === id), total = d.brands.reduce((n, b) => n + b.posts, 0);
  const test = KINDS.find(k => k[0] === kind)[1], kept = d.posts.filter(p => test(p.type)), list = kept.filter(p => !day || p.day === day);
  const shown = best ? [...list].sort((a, b) => (b.stats?.views || 0) - (a.stats?.views || 0)) : list;
  const at = d.months.findIndex(m => m.month === d.month), older = d.months[at + 1], newer = d.months[at - 1];
  if (!total) return <div className="world"><p className="quiet">Nothing here yet. Posts arrive by themselves once ORION has read Instagram.</p></div>;
  return (
    <div className="posted">
      <div className="posted-brands" role="group" aria-label="Brand"><button aria-pressed={!brand} onClick={() => go({ brand: '', month: '' })}><b>All brands</b><small>{total}</small></button>
        {d.brands.filter(b => b.posts || b.id === brand).sort((a, b) => b.posts - a.posts).map(b => <button key={b.id} aria-pressed={brand === b.id} onClick={() => go({ brand: b.id, month: '' })}><BrandFace brand={b} size={34}/><b>{b.name}</b><small>{b.posts}</small></button>)}</div>
      <div className="posted-cols">
        <aside>
          <div className="search-bar"><Search size={16}/><input type="search" value={typed} onChange={e => setTyped(e.target.value)} placeholder="Search every caption" aria-label="Search every caption"/></div>
          {d.month && <section className="month" aria-label="Posting days">
            <header><button onClick={() => go({ month: older.month })} disabled={!older} aria-label="Earlier month"><ChevronLeft size={20}/></button><h2>{named(d.month)}</h2><button onClick={() => go({ month: newer.month })} disabled={!newer} aria-label="Later month"><ChevronRight size={20}/></button></header>
            <div className="month-grid">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((x, i) => <small key={i}>{x}</small>)}
              {Array.from({ length: daysIn(d.month) }, (_, i) => { const key = `${d.month}-${String(i + 1).padStart(2, '0')}`, n = kept.filter(p => p.day === key).length; return <button key={key} style={i ? undefined : { gridColumnStart: (toDate(key).getDay() + 6) % 7 + 1 }} className={n ? `has n${Math.min(3, n)}` : ''} disabled={!n} aria-pressed={day === key} aria-label={`${i + 1}, ${many(n, 'post')}`} onClick={() => setDay(day === key ? null : key)}>{i + 1}{n > 1 && <i>{n}</i>}</button>; })}</div>
          </section>}
        </aside>
        <section>
          <div className="stages" role="group" aria-label="Type">{KINDS.map(([k, f]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{k}<b>{d.posts.filter(p => f(p.type)).length}</b></button>)}</div>
          <div className="posted-sum"><p>{q ? `${many(shown.length, 'match', 'matches')} for “${q}”` : <>{many(shown.length, 'post')}{day ? ` on ${Number(day.slice(8))} ${named(d.month).split(' ')[0]}` : ''}, {big(shown.reduce((s, p) => s + (p.stats?.views || 0), 0))} views</>}</p><button className="few-more" aria-pressed={best} onClick={() => setBest(!best)}>{best ? 'Newest first' : 'Most watched first'}</button></div>
          <Few key={`${d.month}${brand}${kind}${day}${q}${best}`} n={12} empty={q ? 'No caption has those words.' : 'Nothing of this kind.'}>{shown.map(p => <PostLine key={p.id} p={p} brand={of(p.brand_id)}/>)}</Few>
        </section>
      </div>
    </div>
  );
};
