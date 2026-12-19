import { memo } from 'react';
import { AlertCircle, CalendarDays, Check, EyeOff, Film, Flame, Hourglass, ListChecks, MessageSquare, Star } from '../lib/icons';
import { cardColor, onColor } from '../lib/color';
import { prettyDay, today } from '../lib/tasks';
import { GiveAll } from './Give';
import { Avatar } from './ui';

export const FLAGS = { urgent: ['Urgent', Flame, '#FF3B2F'], waiting: ['Waiting for client', Hourglass, '#FFC400'], stuck: ['Stuck', AlertCircle, '#FF7A1A'], star: ['Important', Star, '#FFF15C'] };
export const cardStyle = (c) => { const k = cardColor(c); return k ? { '--k': k, '--on': onColor(k) } : undefined; };

// One card on the board, painted in its own colour
export const BoardCard = memo(({ c, people, onOpen, onDone, lifted }) => {
  const due = c.due_date, late = due && due < today() && c.stage !== 'done', flag = FLAGS[c.flag], Flag = flag?.[1], color = cardColor(c), done = c.stage === 'done', who = [...new Set([...c.people, ...(c.makers || [])])].map(id => people.get(id)).filter(Boolean), p = c.videos ? c.videos_done / c.videos : 0;
  return (
    <article className={`kc ${color ? 'paint' : ''} ${done ? 'is-done' : ''} ${lifted ? 'lifted' : ''}`} style={cardStyle(c)}>
      {flag && <span className="kc-flag" style={{ '--f': flag[2] }}><Flag size={15}/> {flag[0]}</span>}
      {c.labels.length > 0 && <span className="kc-tags">{c.labels.map(l => <i key={l.n} style={{ '--t': l.c, color: onColor(l.c) }}>{l.n}</i>)}</span>}
      <span className="kc-top">{onDone && <button className="kc-tick" data-quiet aria-pressed={done} aria-label={done ? `Open ${c.title} again` : `Mark ${c.title} completed`} onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} onClick={e => { e.stopPropagation(); onDone(c, e); }}><Check size={14} strokeWidth={3.5}/></button>}
        <button className="kc-title" onClick={() => onOpen?.(c.id)}>{c.title}{c.is_private && <EyeOff size={15} aria-label="Private" aria-hidden={false}/>}</button></span>
      {c.videos > 0 && <span className="kc-bar" role="img" aria-label={`${c.videos_done} of ${c.videos} videos finished`}><i style={{ transform: `scaleX(${p})` }}/><em><Film size={15}/> {c.videos_done} of {c.videos}</em></span>}
      {(due || c.checks > 0 || c.comments > 0 || who.length > 0) && <span className="kc-meta">
        {due && <span className={late ? 'late' : ''}><CalendarDays size={15}/> {prettyDay(due, { day: 'numeric', month: 'short' })}</span>}
        {c.checks > 0 && <span className={c.checks === c.checks_done ? 'full' : ''}><ListChecks size={16}/> {c.checks_done}/{c.checks}</span>}
        {c.comments > 0 && <span><MessageSquare size={15}/> {c.comments}</span>}
        {who.length > 0 && <span className="kc-who">{who.slice(0, 4).map(u => <Avatar key={u.id} initials={u.avatar_initials || u.name[0]} size="sm"/>)}</span>}</span>}
      {onDone && !done && c.nobody > 0 && <GiveAll card={c.id} n={c.nobody}/>}
      {done && <span className="kc-stamp" aria-hidden="true">Done</span>}
    </article>
  );
});
