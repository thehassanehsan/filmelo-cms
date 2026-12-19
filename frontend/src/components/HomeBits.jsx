import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { api } from '../utils/api';
import { useWorkspace } from '../context/WorkspaceContext';
import { ArrowRight, Check, Redo } from '../lib/icons';
import { play } from '../lib/sound';
import { prettyDay, tasksChanged } from '../lib/tasks';
import { pointOf } from '../lib/useTasks';
import { BrandBar, barWords } from './BrandBar';
import { BrandFace } from './BrandFace';
import { Avatar, toast } from './ui';

// Every day until a posting day: which brands still have no video for it. Tapping a brand says it's ready.
export const PostingSoon = ({ coming, brands, base }) => {
  const [said, setSaid] = useState({}), list = coming.map(s => ({ ...s, was: s.ready, ready: said[s.brand_id + s.date] ?? s.ready, brand: brands.find(b => b.id === s.brand_id) })).filter(s => s.brand);
  const flip = async (s) => { const k = s.brand_id + s.date, v = !s.ready; setSaid(o => ({ ...o, [k]: v })); play('stage', v ? 3 : 1); try { await api.put(`/posting/${s.brand_id}/${s.date}`, { checks: { ready: v } }); tasksChanged(); } catch (e) { setSaid(o => ({ ...o, [k]: !v })); toast.error(e.message); } };
  const days = [...new Set(list.map(s => s.date))].map(d => ({ d, list: list.filter(s => s.date === d) })).filter(x => x.list.some(s => !s.ready) || x.list[0].days <= 1);
  return days.map(({ d, list: l }) => { const left = l.filter(s => !s.ready).length, n = l[0].days; return (
    <section key={d} className={`soon ${left ? '' : 'ok'} ${left && n <= 1 ? 'hot' : ''}`} aria-label={`Posting on ${prettyDay(d, { weekday: 'long' })}`}>
      <Link to={`${base}/posting`} className="soon-day"><b>{n === 0 ? 'Today' : prettyDay(d, { weekday: 'long' })}</b><span>{n === 0 ? 'is posting day' : n === 1 ? 'is tomorrow' : `is in ${n} days`}</span></Link>
      <div><h2>{left ? `${left} ${left === 1 ? 'video isn’t' : 'videos aren’t'} ready` : 'Every video is ready'}</h2>{left > 0 && <p>Tap a brand once its video is ready.</p>}
        <div className="soon-brands">{(left ? [...l].sort((a, b) => a.was - b.was) : l.filter(s => s.brand_id + s.date in said)).map(s => <button key={s.brand_id} data-quiet aria-pressed={s.ready} onClick={() => flip(s)}><BrandFace brand={s.brand} size={40}/><span>{s.brand.name}</span><i>{s.ready && <Check size={15} strokeWidth={4}/>}</i></button>)}</div></div>
    </section>); });
};

// Videos waiting for an admin's yes
export const ToReview = ({ list, setStatus, base }) => {
  const { setTaskId } = useWorkspace();
  return <section className="today-box review-box" aria-label="To review"><header><h2>To review</h2>{list.length > 0 && <b className="count-hot">{list.length}</b>}</header>
    <ul><AnimatePresence initial={false}>{list.slice(0, 4).map(t => <motion.li key={t.id} layout="position" exit={{ opacity: 0, x: 60 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }}>
      <Avatar initials={t.assignee_initials || '?'} size="md"/><button className="now-task" onClick={() => setTaskId(t.id)}><b>{t.title}</b><small>{[t.client_name, t.assignee_name?.split(' ')[0]].filter(Boolean).join(' · ')}</small></button>
      <button className="rv no" data-quiet onClick={e => setStatus(t, 'in_progress', pointOf(e))} aria-label={`${t.title} needs changes`} title="Needs changes"><Redo size={19}/></button><button className="rv yes" data-quiet onClick={e => setStatus(t, 'done', pointOf(e))} aria-label={`Approve ${t.title}`} title="Approve"><Check size={20} strokeWidth={3.5}/></button></motion.li>)}</AnimatePresence></ul>
    {!list.length && <p className="now-none">Nothing is waiting for your yes.</p>}
    {list.length > 4 && <Link to={`${base}/control?open=review`} className="now-link">All {list.length} <ArrowRight size={16}/></Link>}</section>;
};

// How far each brand is this month
export const BrandProgress = ({ month, brands, base }) => {
  const [more, setMore] = useState(false), rows = month.filter(p => p.active).map(p => ({ ...p, brand: brands.find(b => b.id === p.brand_id) })).filter(p => p.brand).sort((a, b) => !!b.total - !!a.total || a.edited / (a.total || 1) - b.edited / (b.total || 1) || a.brand.name.localeCompare(b.brand.name));
  if (!rows.length) return null;
  const sum = (k) => rows.reduce((n, p) => n + p[k], 0), N = 9;
  return <section className="month-box" aria-label="Brand progress"><header><h2>{prettyDay(new Date().toISOString().slice(0, 10), { month: 'long' })} so far</h2>{sum('total') > 0 && <p><span className="key ed"/>{sum('edited')} of {sum('total')} edited <span className="key out"/>{sum('posted')} posted</p>}</header>
    <div className="month-rows">{(more ? rows : rows.slice(0, N)).map(p => <Link key={p.brand_id} to={`${base}/brands/${p.brand_id}`}><BrandFace brand={p.brand} size={48}/><span><b>{p.brand.name}</b><BrandBar p={p}/><small>{barWords(p)}{p.review ? `, ${p.review} to review` : ''}</small></span></Link>)}</div>
    {rows.length > N && <button className="few-more" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show ${rows.length - N} more`}</button>}</section>;
};
