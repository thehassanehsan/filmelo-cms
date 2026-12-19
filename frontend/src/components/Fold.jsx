import { Children, createContext, useContext, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronRight } from '../lib/icons';

// A page is a short list of closed sections. One opens at a time, and the address
// remembers which, so going back lands where you left.
const Ctx = createContext(null);
export const Folds = ({ start, children }) => {
  const [params, setParams] = useSearchParams(), open = params.get('open') ?? start ?? '';
  const set = (id) => { const p = new URLSearchParams(params); p.set('open', id); setParams(p, { replace: true, preventScrollReset: true }); };
  return <Ctx.Provider value={{ open, set }}><div className="folds">{children}</div></Ctx.Provider>;
};
export const useFold = () => useContext(Ctx);

export const Fold = ({ id, label, count, hint, hot, all, children }) => {
  const { open, set } = useContext(Ctx), on = open === id, row = useRef();
  const flip = () => {
    set(on ? '-' : id);
    // Opening one closes another above it, so keep this heading in sight
    if (!on) requestAnimationFrame(() => requestAnimationFrame(() => { const r = row.current?.getBoundingClientRect(); if (r && (r.top < 70 || r.top > innerHeight * .6)) window.scrollBy({ top: r.top - 90, behavior: 'smooth' }); }));
  };
  return (
    <section className={`fold ${on ? 'on' : ''}`} ref={row}>
      <h2><button onClick={flip} aria-expanded={on}><span className="fold-name">{label}</span><span className="fold-hint">{hint}</span>{count != null && <b className={hot ? 'hot' : ''}>{count}</b>}<ChevronDown size={22}/></button></h2>
      {on && <div className="fold-body">{typeof children === 'function' ? children() : children}{all && <Link className="btn btn-secondary fold-all" to={all[1]}>{all[0]} <ArrowRight size={16}/></Link>}</div>}
    </section>
  );
};

// The first few, and the rest when asked for
export const Few = ({ n = 5, empty, children }) => {
  const list = Children.toArray(children), [more, setMore] = useState(false);
  if (!list.length) return <p className="quiet">{empty}</p>;
  return <div className="few">{more ? list : list.slice(0, n)}{list.length > n && <button className="few-more" onClick={() => setMore(!more)}>{more ? 'Show fewer' : `Show ${list.length - n} more`}</button>}</div>;
};

// One calm line: picture, name, a few words. A link, or a line that opens in place.
export const Line = ({ to, onClick, face, name, note, end, late, children, done }) => {
  const [on, setOn] = useState(false);
  const inside = <>{face}<span className="line-text"><b>{name}</b>{note && <small className={late ? 'late' : ''}>{note}</small>}</span>{end}</>;
  if (to) return <Link to={to} className={`line ${done ? 'is-done' : ''}`}>{inside}<ChevronRight size={18} className="line-go"/></Link>;
  if (onClick) return <button className={`line ${done ? 'is-done' : ''}`} onClick={onClick}>{inside}<ChevronRight size={18} className="line-go"/></button>;
  if (!children) return <div className={`line ${done ? 'is-done' : ''}`}>{inside}</div>;
  return <div className={`line-fold ${on ? 'on' : ''}`}><button className="line" aria-expanded={on} onClick={() => setOn(!on)}>{inside}<ChevronDown size={18} className="line-go"/></button>{on && <div className="line-in">{children}</div>}</div>;
};

export const Tools = ({ pages }) => <div className="tools">{pages.map(p => <Link key={p.to} to={p.to}><p.icon size={24}/><span>{p.label}</span></Link>)}</div>;

// Where a video is on its way to finished
const STAGES = ['todo', 'in_progress', 'review', 'done'], NAMES = ['To do', 'Underway', 'In review', 'Completed'];
export const Stage = ({ status }) => { const at = Math.max(0, STAGES.indexOf(status)); return <span className="stage-track" role="img" aria-label={NAMES[at]}>{STAGES.map((s, i) => <i key={s} className={i <= at && at > 0 ? 'on' : i === 0 ? 'on' : ''}/>)}<em>{NAMES[at]}</em></span>; };
export const Meter = ({ done, total }) => !total ? null : <span className="meter" role="img" aria-label={`${done} of ${total} finished`}><i style={{ '--done': total ? done / total : 0 }}/><em>{done}/{total}</em></span>;
