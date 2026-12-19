import { Avatar } from './ui';
import { Line, Stage } from './Fold';
import { dueDay, dueLabel, today } from '../lib/tasks';

export const isOpen = (t) => t.status !== 'done';
export const isLate = (t) => isOpen(t) && dueDay(t) && dueDay(t) < today();
export const byDue = (a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9');
export const dueWords = (t) => { const d = dueDay(t); return !d ? '' : isLate(t) ? `late, was due ${dueLabel(d)}` : `due ${dueLabel(d).replace(/^T/, 't')}`; };

// A task in one calm line: what it is, whose it is, how far along
export const TaskLine = ({ t, base, who = true, brand = true, stage = true }) => (
  <Line to={`${base}/tasks?task=${t.id}`} done={!isOpen(t)} late={isLate(t)} name={t.title}
    face={who ? <Avatar initials={t.assignee_initials || (t.assignee_name || '?')[0]} size="sm"/> : null}
    note={[brand && t.client_name, isOpen(t) && dueWords(t)].filter(Boolean).join(' · ') || (who ? t.assignee_name || 'Nobody yet' : t.project_title)}
    end={stage && <Stage status={t.status}/>}/>
);
