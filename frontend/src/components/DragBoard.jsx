import { useState } from 'react';
import { createPortal } from 'react-dom';
import { DndContext, DragOverlay, KeyboardSensor, MouseSensor, TouchSensor, pointerWithin, rectIntersection, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { CardFace } from './TaskCard';

// Pick a card up with a mouse, a long press, or the space bar
export const DragBoard = ({ onDrop, children }) => {
  const [task, setTask] = useState(null);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
    useSensor(KeyboardSensor, { keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space', 'Enter'] } }),
  );
  return (
    <DndContext sensors={sensors}
      collisionDetection={(a) => {
        const hits = pointerWithin(a);
        // Days scrolled out of view still sit underneath the tray, so the tray wins
        const tray = hits.filter(h => h.id === 'tray');
        return tray.length ? tray : hits.length ? hits : rectIntersection(a);
      }}
      onDragStart={({ active }) => { setTask(active.data.current.task); navigator.vibrate?.(12); }}
      onDragCancel={() => setTask(null)}
      onDragEnd={({ active, over }) => { setTask(null); if (over) onDrop(active.data.current.task, over.id, active.rect.current.translated); }}>
      {children}
      {createPortal(<DragOverlay dropAnimation={null} zIndex={400}>{task && <CardFace task={task} lifted/>}</DragOverlay>, document.body)}
    </DndContext>
  );
};

export const DropZone = ({ id, className = '', children, ...rest }) => {
  const { setNodeRef, isOver } = useDroppable({ id });
  return <div ref={setNodeRef} className={`${className} ${isOver ? 'over' : ''}`} {...rest}>{children}</div>;
};
