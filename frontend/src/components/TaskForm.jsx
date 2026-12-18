import { useState } from 'react';
import { Spinner, toast } from './ui';

export const TaskForm = ({ initial, projects, users, onSave, onClose }) => {
  const editing = !!initial?.id;
  const [form, setForm] = useState(() => {
    const blank = { title:'', description:'', notes:'', project_id:'', assigned_to:'', status:'todo', priority:'medium', due_date:'', tags:'', monetary_value:'' };
    const start = { ...blank };
    for (const k of Object.keys(blank)) if (initial?.[k] != null) start[k] = initial[k];
    start.due_date = String(start.due_date).slice(0, 10); // the date box needs YYYY-MM-DD
    if (Array.isArray(start.tags)) start.tags = start.tags.join(', ');
    return start;
  });
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target ? e.target.value : e }));

  const handleSubmit = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const tags = form.tags ? form.tags.split(',').map(t=>t.trim()).filter(Boolean) : [];
      await onSave({ ...form, tags, project_id:form.project_id||null, assigned_to:form.assigned_to||null, monetary_value:form.monetary_value||0, due_date:form.due_date||null });
      onClose();
    } catch (err) { toast.error(err.message); } finally { setLoading(false); }
  };

  const professionals = users.filter(u => u.role !== 'client');

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-group"><label className="form-label">Task Title *</label><input className="form-input" autoFocus={!editing} value={form.title} onChange={set('title')} required placeholder="Edit KFC July video" /></div>
      <div className="form-group"><label className="form-label">Description</label><textarea className="form-textarea" value={form.description} onChange={set('description')} placeholder="Task details…" /></div>
      <div className="form-group"><label className="form-label">Internal Notes</label><textarea className="form-textarea" style={{minHeight:60}} value={form.notes} onChange={set('notes')} placeholder="Internal notes…" /></div>
      <div className="form-row">
        <div className="form-group"><label className="form-label">Project</label>
          <select className="form-select" value={form.project_id} onChange={set('project_id')}>
            <option value="">No project</option>
            {projects.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
        <div className="form-group"><label className="form-label">Assign To</label>
          <select className="form-select" value={form.assigned_to} onChange={set('assigned_to')}>
            <option value="">Unassigned</option>
            {professionals.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-group"><label className="form-label">Status</label>
          <select className="form-select" value={form.status} onChange={set('status')}>
            <option value="todo">To Do</option><option value="in_progress">In Progress</option>
            <option value="review">Review</option><option value="done">Done</option>
          </select>
        </div>
        <div className="form-group"><label className="form-label">Priority</label>
          <select className="form-select" value={form.priority} onChange={set('priority')}>
            <option value="low">Low</option><option value="medium">Medium</option>
            <option value="high">High</option><option value="urgent">Urgent</option>
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-group"><label className="form-label">Due Date</label><input className="form-input" type="date" value={form.due_date} onChange={set('due_date')} /></div>
        <div className="form-group"><label className="form-label">Value (PKR/USD)</label><input className="form-input" type="number" value={form.monetary_value} onChange={set('monetary_value')} placeholder="1000" /></div>
      </div>
      <div className="form-group"><label className="form-label">Tags (comma-separated)</label><input className="form-input" value={form.tags} onChange={set('tags')} placeholder="video, social, ads" /></div>
      <div style={{ display:'flex', gap:'0.75rem', justifyContent:'flex-end', marginTop:'0.5rem' }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>{loading?<Spinner/>:(editing?'Save changes':'Create task')}</button>
      </div>
    </form>
  );
};
