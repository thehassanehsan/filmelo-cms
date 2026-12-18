import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api, forget } from '../utils/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Theme management
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('fm_theme');
    return saved || (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#020F11' : '#EBF1F1');
    window.FilmeloApp?.theme?.(theme === 'dark');
  }, [theme]);

  const toggleTheme = () => {
    const next = theme === 'light' ? 'dark' : 'light';
    localStorage.setItem('fm_theme', next);
    setTheme(next);
  };

  const loadUser = useCallback(async () => {
    const token = localStorage.getItem('fm_token');
    if (!token) { setLoading(false); return; }
    try {
      const me = await api.get('/auth/me');
      setUser(me);
    } catch {
      localStorage.removeItem('fm_token');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  const login = async (email, password) => {
    const data = await api.post('/auth/login', { email, password });
    localStorage.setItem('fm_token', data.token);
    forget();
    try { sessionStorage.setItem('fm_intro', '1'); } catch { /* private mode */ }
    setUser(data.user);
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('fm_token');
    forget();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, loadUser, theme, toggleTheme }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
