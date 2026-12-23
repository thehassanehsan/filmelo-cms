import { useCallback, useEffect, useState } from 'react';
import { api } from '../utils/api';
import { toast } from '../components/ui';
import { addDays, toDate, today } from './tasks';

export const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const mondayOf = (day) => addDays(day, -((toDate(day).getDay() + 6) % 7));
export const daysText = (d) => d?.length === 7 ? 'Every day' : d?.length ? [...d].sort((a, b) => (a + 6) % 7 - (b + 6) % 7).map(x => WEEK[x].slice(0, 3)).join(' · ') : 'No set days';
export const doneCount = (slot, steps) => steps.filter(s => slot.checks[s.id]?.done).length;
// Live means posted. Everything else on the checklist is an extra.
export const isPosted = (slot) => !!slot.checks.live?.done;
export const extrasOf = (steps) => steps.filter(s => s.id !== 'live');
export const nextDay = (days) => { for (let i = 0; i < 7 && days?.length; i++) { const d = addDays(today(), i); if (days.includes(toDate(d).getDay())) return d; } return null; };

// The schedule for some days, with every change saved straight away
export const usePosting = (from, days = 7) => {
  const path = `/posting?from=${from}&days=${days}`;
  const [data, setData] = useState(() => api.peek(path) || null);
  const load = useCallback(() => api.get(path).then(setData).catch(e => toast.error(e.message)), [path]);
  useEffect(() => { setData(api.peek(path) || null); load(); window.addEventListener('fm:tasks', load); return () => window.removeEventListener('fm:tasks', load); }, [path, load]);
  const put = (slot) => setData(d => d && ({ ...d, slots: d.slots.map(s => s.brand_id === slot.brand_id && s.date === slot.date ? slot : s) }));
  const save = async (slot, body) => {
    const checks = { ...slot.checks, ...Object.fromEntries(Object.entries(body.checks || {}).map(([k, v]) => [k, { done: v }])) };
    put({ ...slot, ...body, checks });
    try { const r = await api.put(`/posting/${slot.brand_id}/${slot.date}`, body); put(r); return r; }
    catch (e) { put(slot); toast.error(e.message); }
  };
  return { data, load, save, setSteps: (checklist) => setData(d => ({ ...d, checklist })) };
};
