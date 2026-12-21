import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Edit2, UserX, Users } from '../../lib/icons';
import { formFrom } from '../../lib/form';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../utils/api';
import { HideButton } from '../../components/HideButton';
import { Modal, Confirm, Badge, EmptyState, Spinner, Avatar, PrivateTag, fmtDate, toast } from '../../components/ui';

const roleColors = { admin: 'var(--accent)', professional: 'var(--info)', client: 'var(--ok)' };

const UserForm = ({ initial, onSave, onClose }) => {
  const [form, setForm] = useState(() => formFrom({ name: '', email: '', password: '', new_password: '', role: 'professional', backup_email: '', is_active: true }, initial));
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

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
          <label className="form-label">Full Name *</label>
          <input className="form-input" value={form.name} onChange={set('name')} required placeholder="Hassan Ehsan" />
        </div>
        <div className="form-group">
          <label className="form-label">Role *</label>
          <select className="form-select" value={form.role} onChange={set('role')}>
            <option value="admin">Admin</option>
            <option value="professional">Professional</option>
            <option value="client">Client</option>
          </select>
        </div>
      </div>
      <div className="form-row">
        <div className="form-group">
          <label className="form-label">Email *</label>
          <input className="form-input" type="email" value={form.email} onChange={set('email')} required placeholder="user@filmelo.com" />
        </div>
        <div className="form-group">
          <label className="form-label">Backup Email</label>
          <input className="form-input" type="email" value={form.backup_email} onChange={set('backup_email')} placeholder="backup@gmail.com" />
        </div>
      </div>
      {!initial && (
        <div className="form-group">
          <label className="form-label">Password *</label>
          <input className="form-input" type="password" value={form.password} onChange={set('password')} required minLength={8} autoComplete="new-password" placeholder="Min 8 characters" />
          <div className="form-hint">The user can change this after first login.</div>
        </div>
      )}
      {initial && (
        <div className="form-group">
          <label className="form-label">Set a new password</label>
          <input className="form-input" type="password" autoComplete="new-password" minLength={8} value={form.new_password} onChange={set('new_password')} placeholder="Leave empty to keep the current one" />
          <div className="form-hint">They are signed out everywhere and use the new one.</div>
        </div>
      )}
      {initial && (
        <div className="form-group">
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input type="checkbox" checked={form.is_active} onChange={set('is_active')} />
            <span className="form-label" style={{ margin: 0 }}>Account Active</span>
          </label>
        </div>
      )}
      <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
        <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {loading ? <Spinner /> : (initial ? 'Save Changes' : 'Create User')}
        </button>
      </div>
    </form>
  );
};

export const TeamPage = () => {
  const { user: me } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [modal, setModal] = useState(null);
  const [deactivate, setDeactivate] = useState(null);

  const load = async () => {
    setLoading(true);
    try { setUsers(await api.get('/users')); }
    catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const filtered = users.filter(u => {
    const q = search.toLowerCase();
    const ms = !q || u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q);
    const mf = roleFilter === 'all' || u.role === roleFilter;
    return ms && mf;
  });

  const handleSave = async (form) => {
    if (modal?.user) {
      const updated = await api.put(`/users/${modal.user.id}`, form);
      setUsers(prev => prev.map(u => u.id === updated.id ? updated : u));
      toast.success('User updated');
    } else {
      const created = await api.post('/users', form);
      setUsers(prev => [created, ...prev]);
      toast.success('User created');
    }
  };

  const approve = async (u) => {
    try {
      const updated = await api.put(`/users/${u.id}`, { is_active: true });
      setUsers(prev => prev.map(x => x.id === u.id ? updated : x));
      toast.success(u.pending ? `${u.name} can sign in now` : `${u.name} is active again`);
    } catch (err) { toast.error(err.message); }
  };

  const handleDeactivate = async () => {
    await api.delete(`/users/${deactivate.id}`);
    setUsers(prev => prev.map(u => u.id === deactivate.id ? { ...u, is_active: false, pending: false } : u));
    toast.success('User deactivated');
  };

  const counts = { all: users.length, admin: users.filter(u => u.role === 'admin').length, professional: users.filter(u => u.role === 'professional').length, client: users.filter(u => u.role === 'client').length };

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Team</h1>
          <p className="text-sm text-muted">{users.length} total users</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal('add')}><Plus size={15}/> Add User</button>
      </div>

      <div className="filters">
        <div className="search-bar"><Search size={14}/><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search users…" /></div>
        <div className="chips">
        {['all','admin','professional','client'].map(r => (
          <button key={r} className={`btn btn-sm ${roleFilter === r ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setRoleFilter(r)}>
            {r.charAt(0).toUpperCase() + r.slice(1)} ({counts[r]})
          </button>
        ))}
        </div>
      </div>

      <div className="card" style={{ padding: 0 }}>
        {loading ? (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '3rem' }}><Spinner /></div>
        ) : filtered.length === 0 ? (
          <EmptyState icon={<Users size={40}/>} title="No users found" description="Add team members to get started" action={<button className="btn btn-primary" onClick={() => setModal('add')}><Plus size={14}/> Add User</button>} />
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>User</th><th>Email</th><th>Role</th><th>Status</th><th>Joined</th><th></th></tr></thead>
              <tbody>
                {filtered.map(u => (
                  <tr key={u.id}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <Avatar initials={u.avatar_initials || u.name?.[0] || '?'} size="sm" />
                        <Link to={`/admin/people/${u.id}`} style={{ fontWeight: 600, color: 'var(--text)' }}>{u.name}</Link> <PrivateTag on={u.is_hidden}/>
                      </div>
                    </td>
                    <td style={{ fontSize: '0.82rem' }}>{u.email}</td>
                    <td>
                      <span style={{ fontSize: '0.8125rem', fontWeight: 600, color: roleColors[u.role], background: `color-mix(in srgb, ${roleColors[u.role]} 13%, transparent)`, padding: '2px 8px', borderRadius: 99, textTransform: 'capitalize' }}>
                        {u.role}
                      </span>
                    </td>
                    <td>
                      <Badge status={u.pending ? 'pending' : u.is_active ? 'active' : 'inactive'}/>
                    </td>
                    <td style={{ fontSize: '0.8125rem', color: 'var(--text3)' }}>{fmtDate(u.created_at)}</td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.35rem' }}>
                        {u.id !== me.id && <HideButton kind="user" item={u} name={u.name} onChange={h => setUsers(l => l.map(x => x.id === u.id ? { ...x, is_hidden: h } : x))}/>}
                        <button className="btn btn-ghost btn-icon" onClick={() => setModal({ user: u })} title="Edit"><Edit2 size={13}/></button>
                        {!u.is_active && <button className={`btn btn-sm ${u.pending ? 'btn-primary act' : 'btn-secondary'}`} onClick={() => approve(u)}>{u.pending ? 'Approve' : 'Switch on'}</button>}
                        {u.is_active && u.id !== me.id && (
                          <button className="btn btn-danger btn-icon" onClick={() => setDeactivate(u)} title="Deactivate"><UserX size={13}/></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={!!modal} onClose={() => setModal(null)} title={modal?.user ? 'Edit User' : 'Add User'} size="modal-lg">
        {modal && <UserForm initial={modal?.user} onSave={handleSave} onClose={() => setModal(null)} />}
      </Modal>
      <Confirm open={!!deactivate} onClose={() => setDeactivate(null)} onConfirm={handleDeactivate} title="Deactivate User" message={`Deactivate "${deactivate?.name}"? They will lose access to the system.`} danger />
    </>
  );
};
