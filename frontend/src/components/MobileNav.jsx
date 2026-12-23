import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Image, LogOut, Menu, Moon, Plus, Question, X } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { clientPages, inBar, isHere, placeOf, places, roleLabels } from '../lib/worlds';
import { activeItem, mainItems } from './Sidebar';
import { AlertSwitch, SoundSwitch } from './AlertSwitch';
import { MusicRow } from './MusicBox';
import { StyleSwitch } from './StyleSwitch';
import { useFeed } from '../lib/look';
import { ThemeSwitch } from './ThemeSwitch';
import { Avatar } from './ui';

export const MobileNav = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), staff = user.role !== 'client';
  const on = activeItem(user, useLocation().pathname), items = staff ? mainItems(user).filter(inBar) : mainItems(user), rest = staff && on && !items.some(i => i.label === on);
  const links = items.map(p => <Link key={p.label} to={p.to} data-tour={`nav-${p.key || p.label.toLowerCase()}`} data-w={p.tone} className={on === p.label ? 'active' : ''} aria-current={on === p.label ? 'page' : undefined}><i><p.icon size={24}/></i>{p.label}</Link>);
  if (user.role === 'admin') links.splice(3, 0, <button key="+" className="dock-add" data-tour="new" onClick={() => setPanel('create')} aria-label="New task, project or brand"><Plus size={26}/></button>);
  if (staff) links.push(<button key="more" data-tour="menu" className={`dock-more ${rest ? 'active' : ''}`} onClick={() => setPanel('menu')}><i><Menu size={24}/></i>More</button>);
  return <nav className="dock" aria-label="Main">{links}</nav>;
};

// The places that don't fit in a phone's bar, then you: look, sounds, tutorial, sign out
export const MenuSheet = ({ onClose }) => {
  const { user, logout } = useAuth(), { setPanel } = useWorkspace(), path = useLocation().pathname, feed = useFeed(), staff = user.role !== 'client';
  const rows = staff ? places(user).filter(p => !inBar(p)) : clientPages, here = placeOf(user, path);
  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', esc); document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [onClose]);

  return createPortal(
    <div className="sheet-back" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="sheet-grab"/>
        <div className="sheet-head">
          <Avatar initials={user?.avatar_initials || '?'} size="lg"/>
          <div style={{ flex: 1, minWidth: 0 }}><div className="sidebar-user-name">{user?.name}</div><div className="sidebar-logo-role">{roleLabels[user?.is_super ? 'super' : user?.role]}</div></div>
          <button className="modal-close" onClick={onClose} aria-label="Close menu"><X size={18}/></button>
        </div>
        <nav className={`menu-places ${staff ? 'phone-only' : ''}`} aria-label="More places">{rows.map(p => <Link key={p.to} to={p.to} data-close data-tour={`menu-${p.label.toLowerCase()}`} className={(here ? here.key === p.key : isHere(path, p.to)) ? 'active' : ''}><i data-w={p.tone}><p.icon size={24}/></i>{p.label}</Link>)}</nav>
        <div className="sheet-switches">{staff && <StyleSwitch onChange={onClose}/>}<button className="switch-row tour-row" onClick={() => { onClose(); window.dispatchEvent(new Event('fm:tour')); }}><Question size={22}/><div><b>Tutorial</b></div><ChevronDown size={18}/></button><AlertSwitch/><SoundSwitch/><MusicRow/><div className="switch-row"><Moon size={22}/><div><b>Dark mode</b></div><ThemeSwitch/></div></div>
        {!feed && <button className="btn btn-secondary btn-lg" onClick={() => setPanel('scenes')}><Image size={17}/> Change the landscape</button>}
        <button className="btn btn-danger btn-lg" style={{ marginTop: '.6rem' }} onClick={logout}><LogOut size={17}/> Sign out</button>
      </div>
    </div>, document.body);
};
