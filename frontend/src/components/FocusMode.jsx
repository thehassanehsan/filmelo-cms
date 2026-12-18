import { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Minimize2, Pause, Play, Square } from '../lib/icons';
import { clock, useWorkspace } from '../context/WorkspaceContext';
import { api } from '../utils/api';
import { tasksChanged } from '../lib/tasks';
import { celebrate } from '../lib/celebrate';
import { toast } from './ui';

const R = 150, C = 2 * Math.PI * R;

export const FocusMode = () => {
  const { focus, focusLeft, focusOpen, setFocusOpen, pauseFocus, endFocus } = useWorkspace();
  const open = focusOpen && !!focus;

  useEffect(() => {
    if (!open) return;
    const before = document.title;
    const esc = (e) => e.key === 'Escape' && setFocusOpen(false);
    document.addEventListener('keydown', esc);
    return () => { document.title = before; document.removeEventListener('keydown', esc); };
  }, [open, setFocusOpen]);
  useEffect(() => { if (open) document.title = `${clock(focusLeft)} · ${focus.title}`; }, [open, focusLeft, focus]);

  const finish = async (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    try {
      if (focus.id) { await api.put(`/tasks/${focus.id}`, { status: 'done' }); tasksChanged(); }
      celebrate(r.left + r.width / 2, r.top);
      toast.success('Done. Nice work.');
      endFocus();
    } catch (err) { toast.error(err.message); }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div className="focus" role="dialog" aria-modal="true" aria-label="Focus session"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .35 }}>
          <div className="scene breathe" />
          <button className="glass-btn focus-min" onClick={() => setFocusOpen(false)} aria-label="Keep the timer running and go back"><Minimize2 size={18}/></button>
          <motion.div className="focus-body" initial={{ y: 24, scale: .96 }} animate={{ y: 0, scale: 1 }} transition={{ duration: .6, ease: [.16, 1, .3, 1] }}>
            <div className="focus-ring">
              <svg viewBox="0 0 320 320" aria-hidden="true">
                <circle cx="160" cy="160" r={R} className="ring-track" />
                <circle cx="160" cy="160" r={R} className="ring-fill" strokeDasharray={C} strokeDashoffset={C * (1 - focusLeft / focus.total)} />
              </svg>
              <div className="focus-time" role="timer">{clock(focusLeft)}</div>
            </div>
            <h2>{focus.title}</h2>
            <p>{focus.left ? 'Paused' : 'One thing at a time.'}</p>
            <div className="focus-actions">
              <button className="glass-btn" onClick={pauseFocus}>{focus.left ? <><Play size={17}/> Resume</> : <><Pause size={17}/> Pause</>}</button>
              <button className="btn btn-primary" onClick={finish}><Check size={18}/> {focus.id ? 'Mark task done' : 'Finish'}</button>
              <button className="glass-btn" onClick={endFocus}><Square size={15}/> Stop</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
