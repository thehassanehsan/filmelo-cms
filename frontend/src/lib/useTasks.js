import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../utils/api';
import { toast } from '../components/ui';
import { play } from './sound';
import { celebrate } from './celebrate';
import { finished } from './payday';
import { useAuth } from '../context/AuthContext';
import { COLS, savePlan } from './tasks';

// Tasks with instant updates: the screen changes first, and rolls back if the server says no
export const useTasks = () => {
  const { user } = useAuth();
  const [tasks, setTasks] = useState(() => api.peek('/tasks') || []);
  const [loading, setLoading] = useState(() => !api.peek('/tasks'));

  const load = useCallback(async () => {
    try { setTasks(await api.get('/tasks')); }
    catch (err) { toast.error(err.message); } finally { setLoading(false); }
  }, []);
  useEffect(() => {
    load();
    window.addEventListener('fm:tasks', load);
    return () => window.removeEventListener('fm:tasks', load);
  }, [load]);

  const patch = (id, change) => setTasks(list => list.map(t => t.id === id ? { ...t, ...change } : t));

  const setStatus = useCallback(async (task, status, point) => {
    if (task.status === status) return;
    patch(task.id, { status });
    if (status === 'done') celebrate(point?.x, point?.y); else play('stage', COLS.findIndex(c => c.key === status));
    try {
      const saved = await api.put(`/tasks/${task.id}`, { status }); patch(task.id, saved); finished(saved, user);
      toast.success(`Moved to ${COLS.find(c => c.key === status).label}`, { label: 'Undo', run: () => setStatus({ ...task, status }, task.status) });
    } catch (err) { patch(task.id, { status: task.status }); toast.error(err.message); }
  }, [user]);

  const plan = useCallback(async (task, day) => {
    const before = task.planned_for;
    if ('planned_for' in task) patch(task.id, { planned_for: day });
    try { patch(task.id, await savePlan(task, day)); }
    catch (err) { if ('planned_for' in task) patch(task.id, { planned_for: before }); toast.error(err.message); }
  }, []);

  // Work left in a month that is over, that nobody ever had, is kept apart so it never looks like something to do now
  const now = useMemo(() => tasks.filter(t => !t.leftover), [tasks]), leftover = useMemo(() => tasks.filter(t => t.leftover), [tasks]);
  return { tasks: now, leftover, all: tasks, setTasks, loading, load, patch, setStatus, plan };
};

export const pointOf = (e) => { const r = e?.currentTarget?.getBoundingClientRect?.(); return r && { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
