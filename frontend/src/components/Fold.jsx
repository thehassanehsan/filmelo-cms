import { Children, Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, ChevronRight } from '../lib/icons';
import { KINDS, kindStyle } from '../lib/kinds';

// A page is a row of coloured tiles, and the one you picked is open underneath. Each kind of thing
// keeps its colour and picture on every page. The address remembers which, so going back lands where you left.
export const Fold = () => null; // described here, drawn by Folds and Tiles
export const parts = (children) => Children.toArray(children).flatMap(c => c.type === Fragment ? parts(c.props.children) : c).filter(c => c.props?.id);
export const Tiles = ({ list, at, onPick }) => <nav className="kinds" aria-label="Sections">{list.map(({ props: p }) => { const { icon: Icon } = KINDS[p.id] || KINDS.more, on = p.id === at; return (
  <button key={p.id} data-kind={p.id} style={kindStyle(p.id)} aria-pressed={on} onClick={() => !on && onPick(p.id)}><i><Icon size={26}/></i><span>{p.label}</span>{p.count != null && p.count !== '' && <b className={p.hot ? 'hot' : ''}>{p.count}</b>}</button>); })}</nav>;
export const Panel = ({ part: { props: p } }) => { const { icon: Icon } = KINDS[p.id] || KINDS.more; return (
  <section className="panel" data-open={p.id} style={kindStyle(p.id)} key={p.id} aria-label={p.label}><header><Icon size={34}/><div><h2>{p.label}</h2>{p.hint && <p>{p.hint}</p>}</div>{p.all && <Link to={p.all[1]}>{p.all[0]} <ArrowRight size={17}/></Link>}</header>
    <div className="panel-body">{p.children}</div></section>); };
export const Folds = ({ start, children }) => {
  const [params, setParams] = useSearchParams(), list = parts(children), open = params.get('open'), now = list.find(f => f.props.id === open) || list.find(f => f.props.id === start) || list[0];
  const set = (id) => { const p = new URLSearchParams(params); p.set('open', id); setParams(p, { replace: true, preventScrollReset: true }); };
  return <div className="sections"><Tiles list={list} at={now?.props.id} onPick={set}/>{now && <Panel part={now}/>}</div>;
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
const STAGES = ['todo', 'in_progress', 'review', 'done'], NAMES = ['To do', 'Underway', 'Review', 'Completed'];
export const Stage = ({ status }) => { const at = Math.max(0, STAGES.indexOf(status)); return <span className={`vid-stage s-${STAGES[at]}`}>{NAMES[at]}</span>; };
export const Meter = ({ done, total }) => !total ? null : <span className="meter" role="img" aria-label={`${done} of ${total} finished`}><i style={{ '--done': total ? done / total : 0 }}/><em>{done}/{total}</em></span>;
