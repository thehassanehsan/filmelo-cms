import { useState } from 'react';
import { ChevronDown, Flame } from '../lib/icons';
import { api } from '../utils/api';
import { useGet } from '../lib/useGet';
import { play } from '../lib/sound';
import { tasksChanged } from '../lib/tasks';
import { ForWhom, When, Who } from './TaskPicks';
import { Modal, Spinner, fmtCurrency, toast } from './ui';

// What, who, when, for whom. Anything else is one tap further away.
export const NewTask = ({ onClose, start }) => {
  const got = useGet(['/projects', '/users', '/brands']);
  const [t, setT] = useState({ title: '', assigned_to: null, due_date: null, project_id: null, description: '', priority: 'medium', monetary_value: null, ...start }), [more, setMore] = useState(false), [busy, setBusy] = useState(false);
  const set = (k) => (v) => setT(o => ({ ...o, [k]: v }));
  if (!got) return <Modal open onClose={onClose} title="New task"><div className="center-pad"><Spinner/></div></Modal>;
  const [projects, users, brands] = got, people = users.filter(u => u.role !== 'client' && u.is_active !== false && !u.pending), who = people.find(p => p.id === t.assigned_to), rate = Number(who?.flat_rate) || '', pay = t.monetary_value ?? rate;
  const save = async (e) => {
    e.preventDefault(); if (!t.title.trim() || busy) return; setBusy(true);
    try { await api.post('/tasks', { ...t, title: t.title.trim(), monetary_value: pay === '' ? null : pay }); tasksChanged(); play('stage', 2); toast.success(who ? `${who.name.split(' ')[0]} has it now` : 'Task saved'); onClose(); }
    catch (err) { toast.error(err.message); setBusy(false); }
  };
  return (
    <Modal open onClose={onClose} title="New task" size="modal-task">
      <form className="task-new" onSubmit={save}>
        <input className="task-title-input" autoFocus value={t.title} onChange={e => set('title')(e.target.value)} placeholder="What needs doing?" aria-label="What needs doing?" maxLength={255} enterKeyHint="done"/>
        <section><h4>Who</h4><Who people={people} value={t.assigned_to} onChange={set('assigned_to')}/></section>
        {rate !== '' && <section className="rate-line"><label><h4>Pay</h4><input className="form-input" type="number" min="0" inputMode="decimal" value={pay} onChange={e => set('monetary_value')(e.target.value)}/></label><small>{String(pay) === String(rate) ? `${who.name.split(' ')[0]}’s flat rate. Change it for this task if you like.` : <>Only for this task. <button type="button" onClick={() => set('monetary_value')(null)}>Back to {fmtCurrency(rate)}</button></>}</small></section>}
        <section><h4>When</h4><When value={t.due_date} onChange={set('due_date')}/></section>
        {projects.some(p => p.client_id) && <section><h4>For</h4><ForWhom projects={projects} brands={brands} value={t.project_id} onChange={set('project_id')}/></section>}
        <button type="button" className="task-more" aria-expanded={more} onClick={() => setMore(!more)}>More <ChevronDown size={17}/></button>
        {more && <section className="task-extra">
          <button type="button" className="pick" aria-pressed={t.priority === 'urgent'} onClick={() => set('priority')(t.priority === 'urgent' ? 'medium' : 'urgent')}><Flame size={18}/> Urgent</button>
          <label>Details<textarea className="form-textarea" rows={3} value={t.description} onChange={e => set('description')(e.target.value)} placeholder="Links, notes, anything that helps"/></label>
          {rate === '' && <label>Pay for this task<input className="form-input" type="number" min="0" inputMode="decimal" value={pay} onChange={e => set('monetary_value')(e.target.value)} placeholder="0"/></label>}</section>}
        <div className="task-end"><button type="button" className="btn btn-secondary btn-lg" onClick={onClose}>Cancel</button><button className="btn btn-primary btn-lg task-save" disabled={!t.title.trim() || busy}>{busy ? <Spinner/> : who ? `Give to ${who.name.split(' ')[0]}` : 'Save task'}</button></div>
      </form>
    </Modal>
  );
};
