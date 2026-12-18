import { motion } from 'motion/react';
import { useDraggable } from '@dnd-kit/core';
import { Check, Clock, GripVertical } from '../lib/icons';
import { Avatar, PrivateTag } from './ui';
import { dueDay, dueLabel, today } from '../lib/tasks';

const PRIORITY = { urgent: 'Urgent', high: 'High' };

export const DueChip = ({ task }) => {
  const d = dueDay(task);
  if (!d) return null;
  const state = task.status === 'done' ? '' : d < today() ? 'late' : d === today() ? 'now' : '';
  return <span className={`due ${state}`}><Clock size={13}/>{state === 'late' ? `Late · ${dueLabel(d)}` : dueLabel(d)}</span>;
};

export const CardFace = ({ task, onToggle, lifted, handle }) => (
  <div className={`tcard ${lifted ? 'lifted' : ''} ${task.status === 'done' ? 'is-done' : ''}`}>
    {(task.client_name || PRIORITY[task.priority] || task.is_private) && (

      <div className="tcard-labels">
        {task.client_name && <span className="tlabel" style={{ '--c': task.client_color || 'var(--teal)' }}>{task.client_name}</span>}
        {task.is_private && <PrivateTag on/>}
        {PRIORITY[task.priority] && <span className={`tlabel p-${task.priority}`}>{PRIORITY[task.priority]}</span>}
      </div>
    )}
    <div className="tcard-main">
      {onToggle && (
        <button className="tick" aria-label={task.status === 'done' ? `Reopen ${task.title}` : `Mark ${task.title} done`} aria-pressed={task.status === 'done'}
          onPointerDown={e => e.stopPropagation()} onMouseDown={e => e.stopPropagation()} onTouchStart={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()}
          onClick={e => { e.stopPropagation(); onToggle(task, e); }}><Check size={13} strokeWidth={3.5}/></button>
      )}
      <div className="tcard-title">{task.title}</div>
      {handle && <GripVertical size={15} className="grip" aria-hidden="true"/>}
    </div>
    <div className="tcard-meta">
      <DueChip task={task}/>
      {task.project_title && <span className="tcard-project">{task.project_title}</span>}
      {task.assignee_initials && <span title={task.assignee_name}><Avatar initials={task.assignee_initials} size="sm"/></span>}
    </div>
  </div>
);

export const TaskCard = ({ task, onOpen, onToggle }) => {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: task.id, data: { task } });
  return (
    <motion.div layout="position" initial={false} transition={{ type: 'spring', stiffness: 420, damping: 34 }}>
      <div ref={setNodeRef} {...attributes} {...listeners} aria-roledescription="draggable task" aria-label={`${task.title}. Press space to move, or enter to open.`}
        className={`tcard-slot ${isDragging ? 'dragging' : ''}`} onClick={() => onOpen(task)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); onOpen(task); } else listeners?.onKeyDown?.(e); }}>
        <CardFace task={task} onToggle={onToggle}/>
      </div>
    </motion.div>
  );
};
