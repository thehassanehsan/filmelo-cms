import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { ChevronDown, Image, LogOut, Moon, Plus, Question, X } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { clientPages, isHere, roleLabels, worldOf, worlds } from '../lib/worlds';
import { activeItem, mainItems } from './Sidebar';
import { AlertSwitch, SoundSwitch } from './AlertSwitch';
import { StyleSwitch } from './StyleSwitch';
import { useFeed } from '../lib/look';
import { ThemeSwitch } from './ThemeSwitch';
import { Avatar } from './ui';

export const MobileNav = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace();
  const on = activeItem(user, useLocation().pathname), items = mainItems(user);
  const links = items.map(p => <Link key={p.label} to={p.to} data-tour={`nav-${p.label.toLowerCase()}`} data-w={p.key} className={on === p.label ? 'active' : ''} aria-current={on === p.label ? 'page' : undefined}><i><p.icon size={24}/></i>{p.label}</Link>);
  if (user.role === 'admin') links.splice(2, 0, <button key="+" className="dock-add" data-tour="new" onClick={() => setPanel('create')} aria-label="New task"><Plus size={26}/></button>);
  return <nav className="dock" aria-label="Main">{links}</nav>;
};

// Every page, folded into its world: a bottom sheet on phones, a launcher on desktop
export const MenuSheet = ({ onClose }) => {
  const { user, logout } = useAuth(), { setPanel } = useWorkspace(), path = useLocation().pathname, feed = useFeed();
  const all = worlds(user.role, user.is_super);
  const [open, setOpen] = useState(() => worldOf(user.role, user.is_super, path)?.key || null);
  const rows = (list) => <div className="menu-links">{list.map(p => <Link key={p.to} to={p.to} data-close className={isHere(path, p.to) ? 'active' : ''}><p.icon size={20}/>{p.label}</Link>)}</div>;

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
        {all.length === 0 ? rows(clientPages) : feed ? all.map(w => <section key={w.key} className="menu-feed"><h3>{w.label}</h3>{rows([...(w.key === 'work' ? [{ label: 'Brands', to: w.to, icon: w.icon }] : [{ label: w.key === 'team' ? 'Everyone' : 'Admin overview', to: w.to, icon: w.icon }]), ...w.pages.filter(p => !/teamchat$/.test(p.to))])}</section>) : all.map(w => (
          <div key={w.key} className="menu-world" data-w={w.key}>
            <button aria-expanded={open === w.key} onClick={() => setOpen(open === w.key ? null : w.key)}><w.icon size={22}/><b>{w.label}</b><ChevronDown size={18}/></button>
            {open === w.key && rows([{ label: `${w.label} home`, to: w.to, icon: w.icon }, ...w.pages])}
          </div>))}
        {<button className="switch-row tour-row" onClick={() => { onClose(); window.dispatchEvent(new Event('fm:tour')); }}><Question size={22}/><div><b>Tutorial</b></div><ChevronDown size={18}/></button>}
        <div className="sheet-switches">{user.role !== 'client' && <StyleSwitch onChange={onClose}/>}<AlertSwitch/><SoundSwitch/><div className="switch-row"><Moon size={22}/><div><b>Dark mode</b></div><ThemeSwitch/></div></div>
        {!feed && <button className="btn btn-secondary btn-lg" onClick={() => setPanel('scenes')}><Image size={17}/> Change the landscape</button>}
        <button className="btn btn-danger btn-lg" style={{ marginTop: '.6rem' }} onClick={logout}><LogOut size={17}/> Sign out</button>
      </div>
    </div>, document.body);
};
