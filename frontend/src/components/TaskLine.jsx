import { useWorkspace } from '../context/WorkspaceContext';
import { ChevronRight } from '../lib/icons';
import { Stage } from './Fold';
import { WhoButton } from './Give';
import { PrivateTag } from './ui';
import { dueDay, dueLabel, stageOf, today } from '../lib/tasks';

export const isOpen = (t) => t.status !== 'done';
export const isLate = (t) => isOpen(t) && dueDay(t) && dueDay(t) < today();
export const byDue = (a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9');
export const dueWords = (t) => { const d = dueDay(t); return !d ? '' : isLate(t) ? `late since ${dueLabel(d)}` : `due ${dueLabel(d).replace(/^T/, 't')}`; };

// A task in one calm line: what it is, whose it is, how far along
export const TaskLine = ({ t, who = true, brand = true, stage = true, project = false }) => {
  const { setTaskId } = useWorkspace();
  return <div className={`line task ${isOpen(t) ? '' : 'is-done'}`}>{who && <WhoButton t={t}/>}
    <button type="button" className="line-main" onClick={() => setTaskId(t.id)}><span className="line-text"><b>{t.title}<PrivateTag on={t.is_private}/></b><small className={isLate(t) ? 'late' : ''}>{[t.kind === 'static' && 'Static post', brand && t.client_name, project && t.project_title, isOpen(t) && dueWords(t)].filter(Boolean).join(' · ') || (who ? t.assignee_name || 'Nobody yet' : t.project_title)}</small></span>{stage && <Stage status={stageOf(t)}/>}<ChevronRight size={18} className="line-go"/></button></div>;
};
