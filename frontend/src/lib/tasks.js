import { api } from '../utils/api';

export const COLS = [
  { key: 'todo',        label: 'To do',       dot: 'dot-todo' },
  { key: 'shot',        label: 'Shot',        dot: 'dot-todo' },
  { key: 'uploaded',    label: 'Uploaded',    dot: 'dot-todo' },
  { key: 'in_progress', label: 'Underway', dot: 'dot-in_progress' },
  { key: 'review',      label: 'Review',      dot: 'dot-review' },
  { key: 'done',        label: 'Completed',        dot: 'dot-done' },
  { key: 'posted',      label: 'Posted',      dot: 'dot-done' },
];
// Shot and Uploaded are about the footage, before anyone edits. The server keeps them as "to do" plus a date.
// Posted is finished, and out. The server keeps it as finished plus a date, so pay and progress never change with it.
export const stageOf = (t) => t.status === 'done' && t.posted ? 'posted' : t.status === 'todo' && t.footage ? t.footage : t.status;
export const atStage = (k) => k === 'posted' ? { status: 'done', posted: true } : k === 'shot' || k === 'uploaded' ? { status: 'todo', posted: false, footage: k } : { status: k, posted: false, footage: null };
// Only videos are filmed. Designs and other jobs skip those two steps.
export const colsFor = (t) => t.kind === 'static' || (!t.shoot && !t.client_id && 'client_id' in t) ? COLS.filter(c => !['shot', 'uploaded'].includes(c.key)) : COLS;
// Nobody has it and it still has to be made
export const isFree = (t) => !t.assigned_to && ['todo', 'in_progress'].includes(t.status);
export const CARD_COLS = COLS.filter(c => ['todo', 'in_progress', 'review', 'done'].includes(c.key));

// Calendar days as 'YYYY-MM-DD', so time zones never move a date
export const dayKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const today = () => dayKey(new Date());
export const addDays = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
export const toDate = (key) => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
export const dueDay = (t) => t.due_date ? String(t.due_date).slice(0, 10) : null;
export const prettyDay = (key, opts = { weekday: 'short', day: 'numeric', month: 'short' }) => toDate(key).toLocaleDateString('en-GB', opts);
export const dueLabel = (key) => key === today() ? 'Today' : key === addDays(today(), 1) ? 'Tomorrow' : prettyDay(key, { day: 'numeric', month: 'short' });

// ── Planning ── kept on the server; falls back to this device if the server
// has not been updated with the planned_for column yet.
const KEY = 'fm_plan';
const local = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const plannedDay = (t) => {
  if ('planned_for' in t) return t.planned_for ? String(t.planned_for).slice(0, 10) : null;
  return local()[t.id] || null;
};
// The day a task shows up on: the planned day, or else its due day
export const workDay = (t) => plannedDay(t) || dueDay(t);

export const savePlan = async (task, day) => {
  const updated = await api.put(`/tasks/${task.id}`, { planned_for: day });
  if (!('planned_for' in updated)) {
    const all = local();
    if (day) all[task.id] = day; else delete all[task.id];
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* private mode */ }
  }
  return updated;
};

const RANK = { urgent: 0, high: 1, medium: 2, low: 3 };
export const byPriority = (a, b) => (RANK[a.priority] ?? 4) - (RANK[b.priority] ?? 4) || (dueDay(a) || '9').localeCompare(dueDay(b) || '9');

export const tasksChanged = () => window.dispatchEvent(new Event('fm:tasks'));
