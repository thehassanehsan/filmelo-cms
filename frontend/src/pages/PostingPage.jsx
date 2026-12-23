import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useGet } from '../lib/useGet';
import { ChevronLeft, ChevronRight, Plus, Sliders, X } from '../lib/icons';
import { addDays, prettyDay, toDate, today } from '../lib/tasks';
import { WEEK, isPosted, mondayOf, usePosting } from '../lib/posting';
import { PostCard } from '../components/PostCard';
import { madeBy } from '../components/PostedLists';
import { Modal, Spinner, plural, toast } from '../components/ui';

const StepsEditor = ({ steps, onSaved, onClose }) => {
  const [items, setItems] = useState(steps), [busy, setBusy] = useState(false);
  const submit = async (e) => { e.preventDefault(); setBusy(true); try { onSaved(await api.put('/posting/checklist', { items })); toast.success('Checklist saved'); onClose(); } catch (err) { toast.error(err.message); } finally { setBusy(false); } };
  return (
    <form onSubmit={submit}><div className="modal-body"><p style={{ marginBottom: '1rem' }}>“Post is live” is what counts as posted. The rest are extras, there as reminders.</p>
      <div className="steps-edit">{items.map((s, i) => <div key={s.id || i}><input className="form-input" value={s.label} maxLength={80} aria-label={`Step ${i + 1}`} autoFocus={!s.label} onChange={e => setItems(l => l.map((x, j) => j === i ? { ...x, label: e.target.value } : x))}/><button type="button" className="btn btn-ghost btn-icon" disabled={s.id === 'live'} aria-label={`Remove ${s.label || 'step'}`} onClick={() => setItems(l => l.filter((_, j) => j !== i))}><X size={16}/></button></div>)}</div>
      {items.length < 15 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => setItems(l => [...l, { id: `n${Date.now()}`, label: '' }])}><Plus size={15}/> Add a step</button>}</div>
      <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy}>Save checklist</button></div></form>
  );
};

// One day at a time: how many brands are out, who is still to go, who is done
export const PostingPage = () => {
  const { user } = useAuth(), now = today(), [params] = useSearchParams(), want = /^\d{4}-\d\d-\d\d$/.test(params.get('day') || '') ? params.get('day') : null, [from, setFrom] = useState(mondayOf(want || now)), { data, load, save, setSteps } = usePosting(from), got = useGet(['/brands', '/brands/progress']), brands = got?.[0], [picked, setPicked] = useState(want || now), [editing, setEditing] = useState(false);
  const days = Array.from({ length: 7 }, (_, i) => addDays(from, i)), aimed = useRef(want ? mondayOf(want) : '');
  useEffect(() => { if (want) { aimed.current = mondayOf(want); setFrom(mondayOf(want)); setPicked(want); } }, [want]);
  // Open on the first day from today that still has something to post, or else the first day with posts
  useEffect(() => { if (!data || aimed.current === from) return; aimed.current = from; const of = (d, f) => data.slots.some(x => x.date === d && x.status !== 'skipped' && f(x)); setPicked(days.find(d => d >= now && of(d, x => !isPosted(x))) || days.find(d => of(d, () => true)) || (days.includes(now) ? now : days[0])); }, [data, from]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!data || !brands) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const steps = data.checklist, by = Object.fromEntries(brands.map(b => [b.id, b])), all = data.slots.filter(s => by[s.brand_id]), here = from === mondayOf(now), name = (d) => WEEK[toDate(d).getDay()];
  const of = (d) => { const l = all.filter(s => s.date === d && s.status !== 'skipped'); return { l, out: l.filter(isPosted), left: l.filter(s => !isPosted(s)) }; };
  const day = of(picked), off = all.filter(s => s.date === picked && s.status === 'skipped'), sort = (a, b) => by[a.brand_id].name.localeCompare(by[b.brand_id].name), card = (s) => <PostCard key={s.brand_id + s.date} slot={s} brand={by[s.brand_id]} steps={steps} save={save} reload={load} last={day.left.length === 1} made={picked.slice(0, 7) === now.slice(0, 7) ? madeBy(got[1].find(m => m.brand_id === s.brand_id)) : []}/>;
  return (
    <div className="posting one-day">
      <div className="wk-top"><h2>{here ? 'This week' : `${prettyDay(from, { day: 'numeric', month: 'short' })} to ${prettyDay(days[6], { day: 'numeric', month: 'short' })}`}</h2>
        <div className="week-go"><button onClick={() => setFrom(addDays(from, -7))} aria-label="Previous week"><ChevronLeft size={20}/></button>{!here && <button onClick={() => setFrom(mondayOf(now))}>This week</button>}<button onClick={() => setFrom(addDays(from, 7))} aria-label="Next week"><ChevronRight size={20}/></button></div></div>
      <div className="post-days" role="group" aria-label="Days">{days.map(d => { const { l, out } = of(d); return (
        <button key={d} aria-pressed={d === picked} aria-label={`${name(d)}, ${l.length ? `${out.length} of ${l.length} posted` : 'no posts'}`} className={`${d === now ? 'is-today' : ''} ${l.length ? 'has' : ''} ${l.length && out.length === l.length ? 'full' : ''}`} onClick={() => setPicked(d)}><small>{d === now ? 'Today' : prettyDay(d, { weekday: 'short' })}<i> {toDate(d).getDate()}</i></small><b>{l.length ? `${out.length}/${l.length}` : '–'}</b></button>); })}</div>

      {brands.length === 0 ? <div className="card"><p>Add a client and its posting days appear here.</p></div> :
      <div className="post-week"><section className={`post-day picked ${day.l.length ? '' : 'bare'}`} aria-label={name(picked)}>
        <header><h1>{name(picked)} {day.l.length > 0 && <strong className={day.left.length ? '' : 'full'}>{day.out.length}/{day.l.length}</strong>}</h1><p>{!day.l.length ? 'No posts planned.' : !day.left.length ? 'Every brand is posted.' : `${day.out.length} of ${plural(day.l.length, 'brand')} posted. Press Mark posted as soon as a post is live.`}</p>
          {user.role === 'admin' && <button className="btn btn-ghost btn-sm" onClick={() => setEditing(true)}><Sliders size={16}/> Edit extras</button>}</header>
        {day.left.length > 0 && <div className="post-group"><h3>Still to post<b>{day.left.length}</b></h3><div>{day.left.sort(sort).map(card)}</div></div>}
        {day.out.length > 0 && <div className="post-group out"><h3>Posted<b>{day.out.length}</b></h3><div>{day.out.sort(sort).map(card)}</div></div>}
        {off.length > 0 && <div className="post-group off"><h3>Not posting this day</h3><div>{off.map(card)}</div></div>}
      </section></div>}
      <Modal open={editing} onClose={() => setEditing(false)} title="Checklist for each post">{editing && <StepsEditor steps={steps} onSaved={setSteps} onClose={() => setEditing(false)}/>}</Modal>
    </div>
  );
};
