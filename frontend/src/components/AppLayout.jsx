import { useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { Bell, Menu, Trash2, X } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { MobileNav, MenuSheet } from './MobileNav';
import { ThemeSwitch } from './ThemeSwitch';
import { timeAgo } from './ui';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const PAGE_TITLES = {
  '/admin':'Dashboard','/admin/clients':'Clients','/admin/projects':'Projects',
  '/admin/tasks':'Tasks','/admin/reports':'Reports','/admin/invoices':'Invoices',
  '/admin/team':'Team','/admin/activity':'Activity Log','/admin/settings':'Settings',
  '/admin/messages':'Messages','/admin/teamchat':'Team Chat','/admin/drive':'Google Drive',
  '/admin/dailyreports':'Daily Reports','/admin/deliverables':'Deliverables',
  '/admin/sales':'Sales Pipeline','/admin/accounting':'Accounting','/admin/earnings':'Pro Earnings',
  '/admin/more':'More','/admin/export':'Monthly Export',
  '/professional':'Dashboard','/professional/projects':'Projects',
  '/professional/tasks':'My Tasks','/professional/reports':'Reports',
  '/professional/settings':'Settings','/professional/messages':'Messages',
  '/professional/teamchat':'Team Chat','/professional/drive':'Google Drive',
  '/professional/dailyreports':'Daily Reports','/professional/deliverables':'Deliverables',
  '/professional/earnings':'My Earnings',
  '/client':'Dashboard','/client/projects':'My Projects','/client/reports':'Reports',
  '/client/invoices':'Invoices','/client/settings':'Settings','/client/messages':'Messages',
  '/client/deliverables':'Deliverables',
};

const NotifPanel = ({ onClose, onCountChange }) => {
  const [notifs, setNotifs] = useState([]);
  const ref = useRef();
  const navigate = useNavigate();

  useEffect(() => {
    api.get('/notifications').then(setNotifs).catch(() => {});
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);

  const markRead = async (n) => {
    await api.put(`/notifications/${n.id}/read`).catch(() => {});
    setNotifs(p => p.map(x => x.id === n.id ? { ...x, is_read: true } : x));
    onCountChange?.();
    if (n.link) { navigate(n.link); onClose(); }
  };

  const clearOne = async (e, id) => {
    e.stopPropagation();
    await api.delete(`/notifications/${id}`).catch(() => {});
    setNotifs(p => p.filter(x => x.id !== id));
    onCountChange?.();
  };

  const clearAll = async () => {
    await api.delete('/notifications').catch(() => {});
    setNotifs([]);
    onCountChange?.();
  };

  const markAll = async () => {
    await api.put('/notifications/read-all').catch(() => {});
    setNotifs(p => p.map(n => ({ ...n, is_read: true })));
    onCountChange?.();
  };

  return (
    <div className="notif-panel" ref={ref}>
      <div className="notif-panel-header">
        <span>Notifications</span>
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button className="btn btn-ghost btn-sm" onClick={markAll}>Read all</button>
          <button className="btn btn-ghost btn-sm" onClick={clearAll}>
            <Trash2 size={14} /> Clear
          </button>
        </div>
      </div>
      {notifs.length === 0
        ? <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text3)', fontSize: '0.82rem' }}>All caught up ✓</div>
        : notifs.map(n => (
          <div key={n.id} className={`notif-item ${!n.is_read ? 'unread' : ''}`}
            onClick={() => markRead(n)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div className="notif-item-title">{n.title}</div>
              <button className="notif-x" onClick={(e) => clearOne(e, n.id)} aria-label="Clear this notification"><X size={14}/></button>
            </div>
            <div className="notif-item-msg">{n.message}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="notif-item-time">{timeAgo(n.created_at)}</div>
            </div>
          </div>
        ))
      }
    </div>
  );
};

export const AppLayout = ({ children }) => {
  const { user } = useAuth();
  const loc = useLocation();
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const closeNotif = useCallback(() => setNotifOpen(false), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const loadUnread = () => {
    api.get('/notifications').then(d => setUnread(d.filter(n => !n.is_read).length)).catch(() => {});
  };

  useEffect(() => { loadUnread(); }, [loc.pathname]);

  const title = PAGE_TITLES[loc.pathname] || 'Filmelo';

  const dashLink = user?.role === 'admin' ? '/admin'
    : user?.role === 'professional' ? '/professional' : '/client';

  return (
    <div className="app-layout">
      {/* Desktop sidebar — hidden on mobile via CSS */}
      <div className="desktop-sidebar">
        <Sidebar />
      </div>

      <div className="main-area">
        <header className="topbar">
          <Link to={dashLink} className="topbar-logo" aria-label="Go to dashboard">
            <div className="fm-logo-mark" />
          </Link>

          <div className="topbar-title">{title}</div>

          <div className="topbar-actions">
            <ThemeSwitch />
            <div style={{ position: 'relative' }}>
              <button className="topbar-icon-btn" onMouseDown={e => e.stopPropagation()} onClick={() => setNotifOpen(o => !o)}
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={notifOpen}>
                <Bell size={18} />
                {unread > 0 && <span className="notif-dot" />}
              </button>
              {notifOpen && <NotifPanel onClose={closeNotif} onCountChange={loadUnread} />}
            </div>
            <button className="topbar-icon-btn menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
          </div>
        </header>

        <main className="page">
          {children}
        </main>

        <MobileNav />
        {menuOpen && <MenuSheet onClose={closeMenu} />}
      </div>
    </div>
  );
};
