import { Link, useSearchParams } from 'react-router-dom';
import { MusicRow } from '../../components/MusicBox';
import { Suspense, lazy, useState, useEffect } from 'react';
import { Activity, Save } from '../../lib/icons';
import { AlertSwitch, SoundSwitch } from '../../components/AlertSwitch';
import { StyleSwitch } from '../../components/StyleSwitch';
import { api } from '../../utils/api';
import { Avatar, EmptyState, Spinner, toast, timeAgo, PrivateTag } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';

const WORDS = { login: 'signed in', create_user: 'added', update_user: 'updated', approve_user: 'approved', deactivate_user: 'switched off', create_client: 'added the client', delete_client: 'deleted the client', create_project: 'started the project', delete_project: 'deleted the project', create_task: 'added the task', create_shoot: 'planned', delete_shoot: 'deleted', share_project: 'chose what a client sees:', finish_task: 'finished', delete_task: 'deleted the task', create_deliverable: 'uploaded', delete_deliverable: 'deleted', create_report: 'wrote the report', delete_report: 'deleted the report', create_invoice: 'created invoice', invoice_paid: 'marked as paid', delete_invoice: 'deleted invoice', posting_done: 'posted for', paid: 'marked as paid:', take_task: 'took', drop_task: 'put back', made_private: 'made private', made_visible: 'made visible' };
export const activityText = (a) => ({ verb: WORDS[a.action] || a.action?.replace(/_/g, ' '), what: a.details?.title || a.details?.name || a.details?.company_name || '' });

const Everyone = lazy(() => import('./TrailPage').then(m => ({ default: m.Everyone })));
// Two halves: where people went, and what was changed
export const ActivityPage = () => {
  const [q, setQ] = useSearchParams(), tab = q.get('tab') === 'changes' ? 'changes' : 'people';
  return <><div className="page-header"><div className="page-header-left"><h1>Activity</h1><p className="text-sm text-muted">Who came in, where they went, and what they changed</p></div></div>
    <div className="trail-kinds big" role="group" aria-label="Activity"><button aria-pressed={tab === 'people'} onClick={() => setQ({ tab: 'people' }, { replace: true })}>Where people went</button><button aria-pressed={tab === 'changes'} onClick={() => setQ({ tab: 'changes' }, { replace: true })}>What changed</button></div>
    {tab === 'people' ? <Suspense fallback={<div className="center-pad"><Spinner/></div>}><Everyone/></Suspense> : <Changes/>}</>;
};
const Changes = () => {
  const { user } = useAuth();
  const [log, setLog] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/activity').then(setLog).catch(e => toast.error(e.message)).finally(() => setLoading(false));
  }, []);

  const setVisibility = async (entry, visibility) => {
    const put = (v) => setLog(l => l.map(a => a.id === entry.id ? { ...a, visibility: v } : a));
    put(visibility);
    try { await api.put(`/private/log/${entry.id}`, { visibility }); }
    catch (err) { put(entry.visibility); toast.error(err.message); }
  };

  return (
    <>
      <div className="card">
        {loading ? <div className="center-pad"><Spinner/></div>
        : log.length === 0 ? <EmptyState icon={<div className="empty-state-icon"><Activity size={24}/></div>} title="Quiet so far" description="Events appear here as the team works."/>
        : log.map(a => { const { verb, what } = activityText(a); return (
          <div key={a.id} className={`log-row ${a.visibility === 'hidden' ? 'is-hidden' : ''}`}>
            <Avatar who={a.user_id} initials={a.avatar_initials || a.user_name?.[0] || '?'} size="sm"/>
            <div className="log-text">{a.user_id ? <Link to={`/admin/people/${a.user_id}`}><strong>{a.user_name}</strong></Link> : <strong>{a.user_name || 'System'}</strong>} {verb} {what && <b>{what}</b>}<small>{timeAgo(a.created_at)}</small></div>
            {'visibility' in a && user?.is_super && (['made_private', 'made_visible'].includes(a.action) ? <PrivateTag on/> : (
              <select className="form-select log-select" aria-label={`Who can see: ${a.user_name || 'System'} ${verb} ${what}`} value={a.visibility} onChange={e => setVisibility(a, e.target.value)}>
                <option value="all">Everyone sees it</option><option value="nameless">Hide the name</option><option value="hidden">Only me</option>
              </select>))}
          </div>); })}
      </div>
    </>
  );
};

export const SettingsPage = () => {
  const { user, loadUser } = useAuth();
  const [form, setForm] = useState({ name: '', backup_email: '', current_password: '', new_password: '', confirm_password: '' });
  const [loading, setLoading] = useState(false);
  const set = k => e => setForm(f => ({ ...f, [k]: e.target.value }));

  useEffect(() => {
    if (user) setForm(f => ({ ...f, name: user.name || '', backup_email: user.backup_email || '' }));
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.new_password && form.new_password.length < 8) return toast.error('New password must be at least 8 characters');
    if (form.new_password && !form.current_password) return toast.error('Enter your current password first');
    if (form.new_password !== form.confirm_password) return toast.error('New passwords do not match');
    setLoading(true);
    try {
      const { token } = await api.put('/auth/profile', {
        name: form.name,
        backup_email: form.backup_email,
        ...(form.new_password ? { current_password: form.current_password, new_password: form.new_password } : {})
      });
      if (token) localStorage.setItem('fm_token', token); // other devices are signed out
      await loadUser();
      toast.success('Settings saved');
      setForm(f => ({ ...f, current_password: '', new_password: '', confirm_password: '' }));
    } catch (err) { toast.error(err.message); }
    finally { setLoading(false); }
  };

  return (
    <>
      <div className="page-header">
        <div className="page-header-left">
          <h1>Settings</h1>
          <p className="text-sm text-muted">Manage your account. Filmelo notes when you visit and which pages you open, and your admins can see it. Nothing you type is kept.</p>
        </div>
      </div>
      <div style={{ maxWidth: 560 }}>
        <div className="card" style={{ marginBottom: '1.25rem' }}><StyleSwitch/><AlertSwitch/><SoundSwitch/><MusicRow/></div>
        <div className="card" style={{ marginBottom: '1.25rem' }}>
          <div className="card-header"><div className="card-title">Profile</div></div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', marginBottom: '1.5rem' }}>
            <Avatar initials={user?.avatar_initials || user?.name?.[0] || '?'} size="xl" />
            <div>
              <div style={{ fontWeight: 600, color: 'var(--text)', marginBottom: '0.15rem' }}>{user?.name}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--text3)' }}>{user?.email}</div>
              <div style={{ fontSize: '0.8125rem', color: 'var(--accent)', marginTop: '0.15rem', textTransform: 'capitalize' }}>{user?.is_super ? 'Super admin' : user?.role}</div>
            </div>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label">Full Name</label>
              <input className="form-input" value={form.name} onChange={set('name')} placeholder="Your name" />
            </div>
            <div className="form-group">
              <label className="form-label">Backup Email</label>
              <input className="form-input" type="email" value={form.backup_email} onChange={set('backup_email')} placeholder="backup@example.com" />
              <div className="form-hint">Used for password reset notifications.</div>
            </div>
            <hr className="divider" />
            <div style={{ fontWeight: 600, color: 'var(--text)', fontSize: '0.9rem', marginBottom: '1rem' }}>Change Password</div>
            <div className="form-group">
              <label className="form-label">Current Password</label>
              <input className="form-input" type="password" value={form.current_password} onChange={set('current_password')} placeholder="••••••••" />
            </div>
            <div className="form-row">
              <div className="form-group">
                <label className="form-label">New Password</label>
                <input className="form-input" type="password" value={form.new_password} onChange={set('new_password')} placeholder="Min 8 characters" />
              </div>
              <div className="form-group">
                <label className="form-label">Confirm New Password</label>
                <input className="form-input" type="password" value={form.confirm_password} onChange={set('confirm_password')} placeholder="Repeat password" />
              </div>
            </div>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? <Spinner /> : <><Save size={14}/> Save Changes</>}
            </button>
            {(form.name !== (user?.name || '') || form.backup_email !== (user?.backup_email || '') || form.current_password || form.new_password || form.confirm_password) && <button type="button" className="btn btn-secondary" style={{ marginLeft: 10 }} onClick={() => setForm({ name: user.name || '', backup_email: user.backup_email || '', current_password: '', new_password: '', confirm_password: '' })}>Cancel</button>}
          </form>
        </div>
      </div>
    </>
  );
};
