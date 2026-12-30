import { memo } from 'react';
import { AlertCircle, CalendarDays, Check, EyeOff, Film, Flame, Hourglass, ListChecks, MessageSquare, Star } from '../lib/icons';
import { cardColor, onColor } from '../lib/color';
import { COLS, isFree, prettyDay, stageOf, today } from '../lib/tasks';
import { WhoButton } from './Give';
import { Rename } from './Rename';
import { Avatar } from './ui';

export const FLAGS = { urgent: ['Urgent', Flame, '#FF3B2F'], waiting: ['Waiting for client', Hourglass, '#FFC400'], stuck: ['Stuck', AlertCircle, '#FF7A1A'], star: ['Important', Star, '#FFF15C'] };
export const cardStyle = (c) => { const k = cardColor(c); return k ? { '--k': k, '--on': onColor(k) } : undefined; };

// What is still to be made, and who has it. Free ones can be taken right here.
const Items = ({ c, free, onOpen, onTask }) => {
  const open = (c.items || []).filter(v => v.status !== 'done' && (!free || isFree(v))), stat = open.filter(v => v.kind === 'static'), vids = open.filter(v => v.kind !== 'static');
  const line = (v) => <li key={v.id} className={`k-${stageOf(v)} ${isFree(v) ? 'free' : ''}`}><button className="kc-item" onClick={() => (onTask && onTask(v)) || onOpen?.(c.id)}><i aria-hidden="true"/><span>{v.title}<small>{v.assigned_to || v.status !== 'todo' || v.footage ? `${COLS.find(x => x.key === stageOf(v)).label}${isFree(v) && v.footage ? ', free' : ''}` : 'Free'}</small></span></button><WhoButton name t={v}/></li>;
  if (!open.length) return null;
  return <div className="kc-items">{vids.length > 0 && <ul>{vids.map(line)}</ul>}{stat.length > 0 && <><h4>Static posts</h4><ul>{stat.map(line)}</ul></>}</div>;
};

// One card on the board, painted in its own colour
export const BoardCard = memo(({ c, people, onOpen, onDone, lifted, free, onTask, onRename }) => {
  const due = c.due_date, late = due && due < today() && c.stage !== 'done', flag = FLAGS[c.flag], Flag = flag?.[1], color = cardColor(c), done = c.stage === 'done', who = [...new Set([...c.people, ...(c.makers || [])])].map(id => people.get(id)).filter(Boolean), p = c.videos ? c.videos_done / c.videos : 0;
  return (
    <article className={`kc ${color ? 'paint' : ''} ${done ? 'is-done' : ''} ${lifted ? 'lifted' : ''}`} style={cardStyle(c)}>
      {flag && <span className="kc-flag" style={{ '--f': flag[2] }}><Flag size={15}/> {flag[0]}</span>}
      {c.labels.length > 0 && <span className="kc-tags">{c.labels.map(l => <i key={l.n} style={{ '--t': l.c, color: onColor(l.c) }}>{l.n}</i>)}</span>}
      <span className="kc-top">{onDone && <button className="kc-tick" data-quiet aria-pressed={done} aria-label={done ? `Open ${c.title} again` : `Mark ${c.title} completed`} onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onDone(c, e); }}><Check size={14} strokeWidth={3.5}/></button>}
        <button className="kc-title" onClick={() => onOpen?.(c.id)}>{c.title}{c.is_private && <EyeOff size={15} aria-label="Private" aria-hidden={false}/>}</button>{onRename && <Rename name={c.title} what="card" onSave={t => onRename(c, t)}/>}</span>
      {c.videos > 0 && <span className="kc-bar" role="img" aria-label={`${c.videos_done} of ${c.videos} videos finished`}><i style={{ transform: `scaleX(${p})` }}/><em><Film size={15}/> {c.videos_done} of {c.videos}</em></span>}
      {(due || c.checks > 0 || c.comments > 0 || (who.length > 0 && !c.items?.length)) && <span className="kc-meta">
        {due && <span className={late ? 'late' : ''}><CalendarDays size={15}/> {prettyDay(due, { day: 'numeric', month: 'short' })}</span>}
        {c.checks > 0 && <span className={c.checks === c.checks_done ? 'full' : ''}><ListChecks size={16}/> {c.checks_done}/{c.checks}</span>}
        {c.comments > 0 && <span><MessageSquare size={15}/> {c.comments}</span>}
        {who.length > 0 && !c.items?.length && <span className="kc-who">{who.slice(0, 4).map(u => <Avatar key={u.id} initials={u.avatar_initials || u.name[0]} size="sm"/>)}</span>}</span>}
      {!done && !lifted && <Items c={c} free={free} onOpen={onOpen} onTask={onTask}/>}
      {done && <span className="kc-stamp" aria-hidden="true">Done</span>}
    </article>
  );
});
