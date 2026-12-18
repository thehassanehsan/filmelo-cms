import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { NavLink, useLocation } from 'react-router-dom';
import { LogOut, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { homePath, isHere, navSections, roleLabels } from './Sidebar';
import { ThemeSwitch } from './ThemeSwitch';
import { Avatar } from './ui';

const DOCK = {
  admin: ['/admin', '/admin/tasks', '+', '/admin/planner', '/admin/messages'],
  professional: ['/professional', '/professional/tasks', '/professional/planner', '/professional/deliverables', '/professional/messages'],
  client: ['/client', '/client/projects', '/client/deliverables', '/client/reports', '/client/messages'],
};

const SHORT = { Deliverables: 'Files', Messages: 'Chat' }; // five tabs have to fit a small phone

export const MobileNav = () => {
  const { user } = useAuth();
  const { setPanel } = useWorkspace();
  const loc = useLocation();
  const all = navSections(user.role).flatMap(s => s.items);
  return (
    <nav className="dock" aria-label="Main">
      {DOCK[user.role].map(to => {
        if (to === '+') return <button key="+" className="dock-add" onClick={() => setPanel('create')} aria-label="New task"><Plus size={26} strokeWidth={2.6}/></button>;
        const tab = all.find(i => i.to === to);
        return (
          <NavLink key={to} to={to} end={to === homePath(user.role)} className={isHere(loc.pathname, to) ? 'active' : ''}>
            <i><tab.icon size={22}/></i>{SHORT[tab.label] || tab.label}
          </NavLink>
        );
      })}
    </nav>
  );
};

// Every page in the portal: a bottom sheet on phones, a launcher on desktop
export const MenuSheet = ({ onClose }) => {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const isActive = (to) => isHere(loc.pathname, to);

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);

  return createPortal(
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="sheet-grab" />
        <div className="sheet-head">
          <Avatar initials={user?.avatar_initials || '?'} size="lg"/>
          <div style={{ flex:1, minWidth:0 }}>
            <div className="sidebar-user-name">{user?.name}</div>
            <div className="sidebar-logo-role">{roleLabels[user?.is_super ? 'super' : user?.role]}</div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close menu"><X size={18}/></button>
        </div>
        {navSections(user?.role, user?.is_super).map((sec, i) => (
          <div key={i}>
            <div className="sheet-label">{sec.label}</div>
            <div className="sheet-tiles">
              {sec.items.map(item => (
                <NavLink key={item.to} to={item.to} data-vt={item.to.endsWith('-map') ? 'mask' : undefined} data-close end={item.to.split('/').length === 2}
                  className={`sheet-tile ${isActive(item.to) ? 'active' : ''}`}>
                  <item.icon size={20} />
                  {item.label}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
        <div className="sheet-foot">
          <span>Dark mode</span><ThemeSwitch />
        </div>
        <button className="btn btn-danger btn-lg" style={{ marginTop:'1rem' }} onClick={logout}><LogOut size={17}/> Sign out</button>
      </div>
    </div>,
    document.body
  );
};
