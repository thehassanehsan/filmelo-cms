import { useState, useEffect } from 'react';
import { Plus, Search, Edit2, Trash2, Receipt, CheckCircle } from '../../lib/icons';
import { today } from '../../lib/tasks';
import { formFrom } from '../../lib/form';
import { api } from '../../utils/api';
import { Modal, Confirm, Badge, EmptyState, Spinner, fmtDate, fmtCurrency, toast, Roll } from '../../components/ui';

const InvoiceForm = ({ initial, clients, projects, onSave, onClose }) => {
  const [form, setForm] = useState(() => formFrom({ client_id: '', project_id: '', amount: '', due_date: '', notes: '' }, initial));
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try { await onSave(form); onClose(); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  return (
    <form onSubmit={handleSubmit}>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Client *</label>
          <select className="form-select" value={form.client_id} disabled={!!initial} onChange={e => setForm(f => ({ ...f, client_id: e.target.value, project_id: '' }))} required>
            <option value="">Select client</option>
            {initial && !clients.some(c => c.id === form.client_id) && <option value={form.client_id}>{initial.client_name || 'Former client'}</option>}{clients.map(c => <option key={c.id} value={c.id}>{c.company_name}</option>)}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Project</label>
          <select className="form-select" value={form.project_id} disabled={!!initial} onChange={set('project_id')}>
            <option value="">No project</option>
            {projects.filter(p => !form.client_id || p.client_id === form.client_id).map(p => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Amount (USD) *</label>
          <input className="form-input" type="number" step="0.01" value={form.amount} onChange={set('amount')} required placeholder="2500.00" />
        </div>
        <div className="form-group">
          <label className="form-label">Due Date</label>
          <input className="form-input" type="date" value={form.due_date} onChange={set('due_date')} />
        </div>
      </div>
      <div className="form-group">
        <label className="form-label">Notes</label>
        <textarea className="form-textarea" value={form.notes} onChange={set('notes')} placeholder="Invoice notes or payment instructions…" />
      </div>
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <Spinner /> : (initial ? 'Save Changes' : 'Create Invoice')}
        </button>
      </div>
    </form>
  );
};

export const InvoicesPage = ({ readOnly = false }) => {
  const [invoices, setInvoices] = useState([]);
  const [clients, setClients] = useState([]);
  const [projects, setProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState(null);
  const [del, setDel] = useState(null);

  const load = async () => {
    setLoading(true);
    try {
      const [inv, c, p] = await Promise.all([api.get('/invoices'), api.get('/clients'), api.get('/projects')]);
      setInvoices(inv); setClients(c); setProjects(p);
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = invoices.filter(i => {
    const q = search.toLowerCase();
    return !q || i.invoice_number?.toLowerCase().includes(q) || i.client_name?.toLowerCase().includes(q);
  });

  const totalPaid = invoices.filter(i => i.status === 'paid').reduce((s, i) => s + Number(i.amount), 0);
  const totalPending = invoices.filter(i => ['pending', 'overdue'].includes(i.status)).reduce((s, i) => s + Number(i.amount), 0);

  const handleSave = async (form) => {
    if (modal?.invoice) {
      const { amount, due_date, notes } = form;
      const updated = await api.put(`/invoices/${modal.invoice.id}`, { amount, due_date, notes });
      setInvoices(prev => prev.map(i => i.id === updated.id ? updated : i));
      toast.success('Invoice saved');
      return;
    }
    const created = await api.post('/invoices', form);
    setInvoices(prev => [created, ...prev]);
    toast.success('Invoice created');
  };

  const markPaid = async (inv) => {
    const set = async (body) => { const u = await api.put(`/invoices/${inv.id}`, body); setInvoices(prev => prev.map(i => i.id === u.id ? u : i)); };
    try {
      await set({ status: 'paid', paid_date: today() });
      toast.success(`${inv.invoice_number} marked as paid`, { label: 'Undo', run: () => set({ status: 'pending' }).catch(e => toast.error(e.message)) });
    } catch (err) { toast.error(err.message); }
  };

  const handleDelete = async () => {
    await api.delete(`/invoices/${del.id}`);
    setInvoices(prev => prev.filter(i => i.id !== del.id));
    toast.success('Invoice deleted');
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Invoices</h1>
          <p className="text-sm text-muted">{invoices.length} invoice{invoices.length === 1 ? '' : 's'}</p>
        </div>
        {!readOnly && <button className="btn btn-primary" onClick={() => setModal('add')}><Plus size={15}/> New Invoice</button>}
      </div>

      {!readOnly && (
        <div className="stats-grid" style={{ marginBottom: '1.5rem' }}>
          <div className="stat-card">
            <div className="stat-icon green"><Receipt size={18}/></div>
            <div className="stat-info"><div className="stat-value"><Roll value={fmtCurrency(totalPaid)}/></div><div className="stat-label">Total Paid</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon yellow"><Receipt size={18}/></div>
            <div className="stat-info"><div className="stat-value"><Roll value={fmtCurrency(totalPending)}/></div><div className="stat-label">Waiting to be paid</div></div>
          </div>
          <div className="stat-card">
            <div className="stat-icon blue"><Receipt size={18}/></div>
            <div className="stat-info"><div className="stat-value"><Roll value={invoices.length}/></div><div className="stat-label">Total Invoices</div></div>
          </div>
        </div>
      )}

      <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div className="search-bar"><Search size={14}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search invoices…" /></div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Spinner /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Receipt size={40}/>} title="No invoices" description="Create your first invoice" action={!readOnly && <button className="btn btn-primary" onClick={() => setModal('add')}><Plus size={14}/> New Invoice</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Invoice #</th><th>Client</th><th>Project</th><th>Amount</th><th>Status</th><th>Due Date</th><th>Paid</th>{!readOnly && <th></th>}</tr></thead>
              <tbody>
                {filtered.map(i => (
                  <tr key={i.id}>
                    <td><span style={{ fontFamily: 'var(--font-display)', fontSize: '0.85rem', color: 'var(--text)' }}>{i.invoice_number}</span></td>
                    <td style={{ fontSize: '0.82rem' }}>{i.client_name || '—'}</td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text3)' }}>{i.project_title || '—'}</td>
                    <td><span style={{ fontWeight: 600, color: 'var(--text)' }}>{fmtCurrency(i.amount)}</span></td>
                    <td><Badge status={i.status} /></td>
                    <td style={{ fontSize: '0.8125rem' }}>{fmtDate(i.due_date)}</td>
                    <td style={{ fontSize: '0.8125rem' }}>{fmtDate(i.paid_date)}</td>
                    {!readOnly && (
                      <td>
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          {['pending', 'overdue'].includes(i.status) && (
                            <button className="btn btn-ghost btn-icon" style={{ color: 'var(--green)' }} onClick={() => markPaid(i)} title="Mark paid"><CheckCircle size={13}/></button>
                          )}
                          <button className="btn btn-ghost btn-icon" onClick={() => setModal({ invoice: i })} title="Edit"><Edit2 size={13}/></button>
                          <button className="btn btn-danger btn-icon" onClick={() => setDel(i)} title="Delete"><Trash2 size={13}/></button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.invoice ? `Edit ${modal.invoice.invoice_number}` : 'New invoice'} size="modal-lg">
        {modal && <InvoiceForm initial={modal?.invoice} clients={clients} projects={projects} onSave={handleSave} onClose={() => setModal(null)} />}
      </Modal>
      <Confirm open={!!del} onClose={() => setDel(null)} onConfirm={handleDelete} title="Delete Invoice" message={`Delete invoice ${del?.invoice_number}?`} danger />
    </>
  );
};
