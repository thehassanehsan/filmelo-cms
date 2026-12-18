import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { ChevronRight, LogOut, Plus, X } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { placeOf, places, roleLabels } from './Sidebar';
import { ThemeSwitch } from './ThemeSwitch';
import { Avatar } from './ui';

const DOCK = { admin: ['Today', 'Board', '+', 'Posting', 'Brands'], professional: ['Today', 'Board', 'Posting', 'Brands', 'Chat'], client: ['Home', 'Projects', 'Files', 'Reports', 'Chat'] };

export const MobileNav = () => {
  const { user } = useAuth();
  const { setPanel } = useWorkspace();
  const all = places(user.role), here = placeOf(all, useLocation().pathname);
  return (
    <nav className="dock" aria-label="Main">
      {DOCK[user.role].map(name => {
        if (name === '+') return <button key="+" className="dock-add" onClick={() => setPanel('create')} aria-label="New task"><Plus size={26}/></button>;
        const p = all.find(i => i.label === name);
        return <Link key={name} to={p.to} className={here?.label === name ? 'active' : ''} aria-current={here?.label === name ? 'page' : undefined}><i><p.icon size={24}/></i>{name}</Link>;
      })}
    </nav>
  );
};

// Every page in the portal: a bottom sheet on phones, a launcher on desktop
export const MenuSheet = ({ onClose }) => {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const all = places(user.role, user.is_super), here = placeOf(all, loc.pathname);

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
        <div className="sheet-tiles">
          {all.slice(0, 6).map(p => <Link key={p.label} to={p.to} data-close className={`sheet-tile ${here?.label === p.label ? 'active' : ''}`}><p.icon size={28}/>{p.label}</Link>)}
        </div>
        {all.length > 6 && <div className="sheet-rows">
          {all.slice(6).map(p => <Link key={p.label} to={p.to} data-close className={here?.label === p.label ? 'active' : ''}><p.icon size={22}/><b>{p.label}</b><small>{p.tabs.length > 1 ? p.tabs.map(x => x.label).join(', ') : ''}</small><ChevronRight size={15}/></Link>)}
        </div>}
        <div className="sheet-foot">
          <span>Dark mode</span><ThemeSwitch />
        </div>
        <button className="btn btn-danger btn-lg" style={{ marginTop:'1rem' }} onClick={logout}><LogOut size={17}/> Sign out</button>
      </div>
    </div>,
    document.body
  );
};
