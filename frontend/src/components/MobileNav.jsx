import { NavLink, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  LayoutDashboard, Briefcase, CheckSquare, FileText,
  MessageSquare, Film, Building2, LogOut, X
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { navSections, roleLabels } from './Sidebar';
import { ThemeSwitch } from './ThemeSwitch';

const ADMIN_TABS = [
  { label:'Home',     icon:LayoutDashboard, to:'/admin' },
  { label:'Clients',  icon:Building2,       to:'/admin/clients' },
  { label:'Projects', icon:Briefcase,       to:'/admin/projects' },
  { label:'Tasks',    icon:CheckSquare,     to:'/admin/tasks' },
  { label:'Messages', icon:MessageSquare,   to:'/admin/messages' },
];
const PROF_TABS = [
  { label:'Home',     icon:LayoutDashboard, to:'/professional' },
  { label:'Tasks',    icon:CheckSquare,     to:'/professional/tasks' },
  { label:'Deliverables', icon:Film,            to:'/professional/deliverables' },
  { label:'Messages', icon:MessageSquare,   to:'/professional/messages' },
  { label:'Daily',    icon:FileText,        to:'/professional/dailyreports' },
];
const CLIENT_TABS = [
  { label:'Home',     icon:LayoutDashboard, to:'/client' },
  { label:'Projects', icon:Briefcase,       to:'/client/projects' },
  { label:'Deliverables', icon:Film,            to:'/client/deliverables' },
  { label:'Reports',  icon:FileText,        to:'/client/reports' },
  { label:'Messages', icon:MessageSquare,   to:'/client/messages' },
];

export const MobileNav = () => {
  const { user } = useAuth();
  const loc = useLocation();
  const role = user?.role;

  const tabs = role === 'admin' ? ADMIN_TABS
    : role === 'professional' ? PROF_TABS
    : CLIENT_TABS;

  const isActive = (to) => {
    if (to.split('/').length === 2) return loc.pathname === to;
    return loc.pathname.startsWith(to);
  };

  return (
    <nav className="dock" aria-label="Main">
      {tabs.map(tab => (
        <NavLink key={tab.to} to={tab.to} className={isActive(tab.to) ? 'active' : ''} end={tab.to.split('/').length === 2}>
          <tab.icon size={20} strokeWidth={isActive(tab.to) ? 2.4 : 2} />
          {tab.label}
        </NavLink>
      ))}
    </nav>
  );
};

// Every page in the portal, one tap from the header on a phone
export const MenuSheet = ({ onClose }) => {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const isActive = (to) => to.split('/').length === 2 ? loc.pathname === to : loc.pathname.startsWith(to);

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
          <div className="fm-logo-mark" />
          <div style={{ flex:1, minWidth:0 }}>
            <div className="sidebar-user-name">{user?.name}</div>
            <div className="sidebar-logo-role">{roleLabels[user?.role]}</div>
          </div>
          <button className="modal-close" onClick={onClose} aria-label="Close menu"><X size={18}/></button>
        </div>
        {navSections(user?.role).map((sec, i) => (
          <div key={i}>
            <div className="sheet-label">{sec.label}</div>
            <div className="sheet-tiles">
              {sec.items.map(item => (
                <NavLink key={item.to} to={item.to} onClick={onClose} end={item.to.split('/').length === 2}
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
