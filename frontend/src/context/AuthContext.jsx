import { stopTrail } from '../lib/track';
import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { leaveDevice } from '../lib/push';
import { api, forget } from '../utils/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  // Theme management
  const [theme, setTheme] = useState(() => {
    try { return localStorage.getItem('fm_look') || 'dark'; } catch { return 'dark'; }
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#0B0D12');
    window.FilmeloApp?.theme?.(theme === 'dark');
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('fm_look', next);
    setTheme(next);
  };

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('fm_token');
    if (!token) { setLoading(false); return; }
    try {
      const me = await api.get('/auth/me');
      setUser(me);
    } catch (err) {
      // Only a real sign-out ends the session; a dropped connection doesn't
      if (err.status === 401) localStorage.removeItem('fm_token');
      else setOffline(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  useEffect(() => {
    const out = () => { leaveDevice(); localStorage.removeItem('fm_token'); forget(); setUser(null); };
    window.addEventListener('fm:signed-out', out);
    return () => window.removeEventListener('fm:signed-out', out);
  }, []);

  const enter = (data) => {
    localStorage.setItem('fm_token', data.token);
    forget();
    try { sessionStorage.setItem('fm_intro', '1'); } catch { /* private mode */ }
    setUser(data.user);
    return data.user;
  };
  const login = async (email, password) => enter(await api.post('/auth/login', { email, password }));

  const logout = () => {
    stopTrail();
    leaveDevice();
    localStorage.removeItem('fm_token');
    try { sessionStorage.removeItem('fm_view_as'); } catch { /* private mode */ }
    forget();
    setUser(null);
  };

  if (offline && !user) return (
    <div className="offline"><h1>Can’t reach Filmelo.</h1><p>You’re still signed in. Check your connection, then try again.</p><button className="btn btn-primary" onClick={() => location.reload()}>Try again</button></div>
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, enter, logout, loadUser, theme, toggleTheme }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
