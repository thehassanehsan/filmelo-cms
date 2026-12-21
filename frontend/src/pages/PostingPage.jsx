import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useGet } from '../lib/useGet';
import { ChevronLeft, ChevronRight, Plus, Sliders, X } from '../lib/icons';
import { addDays, prettyDay, toDate, today } from '../lib/tasks';
import { WEEK, doneCount, mondayOf, nextDay, usePosting } from '../lib/posting';
import { PostCard } from '../components/PostCard';
import { Ring } from '../components/BrandFace';
import { Modal, Spinner, plural, toast } from '../components/ui';

const StepsEditor = ({ steps, onSaved, onClose }) => {
  const [items, setItems] = useState(steps), [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); try { onSaved(await api.put('/posting/checklist', { items })); toast.success('Checklist saved'); onClose(); } catch (err) { toast.error(err.message); } finally { setBusy(false); } };
  return (
    <form onSubmit={submit}><div className="modal-body"><p style={{ marginBottom: '1rem' }}>Every post on the schedule uses these steps.</p>
      <div className="steps-edit">{items.map((s, i) => <div key={s.id || i}><input className="form-input" value={s.label} maxLength={80} aria-label={`Step ${i + 1}`} autoFocus={!s.label} onChange={e => setItems(l => l.map((x, j) => j === i ? { ...x, label: e.target.value } : x))}/><button type="button" className="btn btn-ghost btn-icon" aria-label={`Remove ${s.label || 'step'}`} onClick={() => setItems(l => l.filter((_, j) => j !== i))}><X size={16}/></button></div>)}</div>
      {items.length < 15 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setItems(l => [...l, { id: `n${Date.now()}`, label: '' }])}><Plus size={15}/> Add a step</button>}</div>
      <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>Save checklist</button></div></form>
  );
};

export const PostingPage = () => {
  const { user } = useAuth();
  const now = today();
  const [from, setFrom] = useState(mondayOf(now));
  const { data, load, save, setSteps } = usePosting(from);
  const got = useGet(['/brands']), brands = got?.[0];
  const [picked, setPicked] = useState(nextDay([2, 5]) <= addDays(mondayOf(now), 6) ? nextDay([2, 5]) : now);
  const [left, setLeft] = useState(false), [editing, setEditing] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const strip = useRef();
  useEffect(() => { if (!days.includes(picked)) setPicked(days.find(d => [2, 5].includes(toDate(d).getDay()))); }, [from]); // eslint-disable-line react-hooks/exhaustive-deps
  // On a phone only one day shows: open on the first day from today that still has something to do
  const aimed = useRef('');
  useEffect(() => { if (!data || aimed.current === from) return; aimed.current = from; const todo = (d) => data.slots.some(x => x.date === d && x.status !== 'skipped' && doneCount(x, data.checklist) < data.checklist.length); const d = days.find(x => x >= now && todo(x)); if (d && !todo(picked)) setPicked(d); }, [data, from]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !brands) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;

  const steps = data.checklist, by = Object.fromEntries(brands.map(b => [b.id, b]));
  const all = data.slots.filter(s => by[s.brand_id]), live = all.filter(s => s.status !== 'skipped');
  const full = live.filter(s => doneCount(s, steps) === steps.length).length;
  const on = (d) => all.filter(s => s.date === d && (!left || (s.status !== 'skipped' && doneCount(s, steps) < steps.length)));
  const thisWeek = from === mondayOf(now);
  const label = `${prettyDay(from, { day: 'numeric', month: 'short' })} to ${prettyDay(days[6], { day: 'numeric', month: 'short' })}`;
  return (
    <div className="posting">
      <section className="posting-head">
        <Ring value={full} total={live.length} size={84}><span>{full}</span></Ring>
        <div><h1>{live.length === 0 ? 'A quiet week.' : full === live.length ? <>Every post, <span className="marker">finished.</span></> : <>{plural(live.length - full, 'post')} <span className="marker">to finish.</span></>}</h1><p>{label}{live.length ? ` · ${full} of ${live.length} done` : ''}</p></div>
        <div className="posting-tools">
          <div className="seg-pill"><button onClick={() => setFrom(addDays(from, -7))} aria-label="Previous week"><ChevronLeft size={16}/></button><button onClick={() => { setFrom(mondayOf(now)); setPicked(now); }} aria-pressed={thisWeek}>This week</button><button onClick={() => setFrom(addDays(from, 7))} aria-label="Next week"><ChevronRight size={16}/></button></div>
          <button className="btn btn-secondary btn-sm" aria-pressed={left} onClick={() => setLeft(l => !l)}>{left ? 'Show all' : 'Unfinished only'}</button>
          {user.role === 'admin' && <button className="btn btn-secondary btn-sm" onClick={() => setEditing(true)}><Sliders size={16}/> Checklist</button>}
        </div>
      </section>

      <div className="post-days" ref={strip} role="group" aria-label="Days">{days.map(d => { const l = live.filter(s => s.date === d), f = l.filter(s => doneCount(s, steps) === steps.length).length; return (
        <button key={d} aria-pressed={d === picked} className={`${d === now ? 'is-today' : ''} ${l.length ? 'has' : ''}`} onClick={() => setPicked(d)}><small>{prettyDay(d, { weekday: 'short' })}</small><b>{toDate(d).getDate()}</b><em>{l.length ? `${f}/${l.length}` : '·'}</em></button>); })}</div>

      {brands.length === 0 ? <div className="card"><p>Add a client and its posting days appear here.</p></div> :
      <div className="post-week">{days.map(d => { const list = on(d); return (
        <section key={d} className={`post-day ${d === picked ? 'picked' : ''} ${list.length ? '' : 'bare'} ${d === now ? 'is-today' : ''}`} style={{ '--grow': Math.min(4, 1 + list.length) }} aria-label={WEEK[toDate(d).getDay()]}>
          <header><b>{toDate(d).getDate()}</b><span>{WEEK[toDate(d).getDay()]}<small>{d === now ? 'Today' : list.length ? plural(list.length, 'brand') : ''}</small></span></header>
          {list.map(s => <PostCard key={s.brand_id + s.date} slot={s} brand={by[s.brand_id]} steps={steps} save={save} reload={load}/>)}
          {list.length === 0 && <p className="bare-note">{left ? 'Nothing left here.' : 'No posts planned.'}</p>}
        </section>); })}</div>}
      <Modal open={editing} onClose={() => setEditing(false)} title="Posting checklist">{editing && <StepsEditor steps={steps} onSaved={setSteps} onClose={() => setEditing(false)}/>}</Modal>
    </div>
  );
};
