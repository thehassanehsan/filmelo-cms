import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/ui';
import { BrandPanel, InputField } from './AuthPages';

// Single-use setup for the super admin. The key sits after the # so it never reaches server logs.
export const SetupPage = () => {
  const { enter } = useAuth();
  const nav = useNavigate();
  const [key] = useState(() => window.location.hash.slice(1));
  const [password, setPassword] = useState('');
  const [again, setAgain] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setError('');
    if (password.length < 8) return setError('Use at least 8 characters');
    if (password !== again) return setError('The two passwords don’t match');
    setBusy(true);
    try { enter(await api.post('/auth/setup', { token: key, password })); nav('/admin', { replace: true }); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  };
  return (
    <div className="auth-root"><BrandPanel/>
      <div className="auth-panel"><div className="auth-card">
        <h2>Welcome, Hassan.</h2>
        <p style={{ margin: '.6rem 0 1.6rem' }}>Choose a password for your super admin account, <strong>thehassanehsan@gmail.com</strong>. This link works once.</p>
        <form onSubmit={submit}>
          <input type="text" autoComplete="username" value="thehassanehsan@gmail.com" readOnly hidden/>
          <InputField label="New password" type="password" value={password} onChange={setPassword} placeholder="At least 8 characters" icon={Lock} required/>
          <InputField label="Type it again" type="password" value={again} onChange={setAgain} placeholder="Same password" icon={Lock} required/>
          {error && <div className="form-error" style={{ marginBottom: '1rem' }} role="alert">{error}</div>}
          <button className="btn btn-primary btn-lg" disabled={busy || !key}>{busy ? <Spinner/> : 'Open my workspace'}</button>
        </form>
      </div></div>
    </div>
  );
};
