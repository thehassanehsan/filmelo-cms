import { Link, useLocation } from 'react-router-dom';
import { LayoutGrid, MessageSquare, Search } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { clientPages, homePath, homeTab, isHere, worldOf, worlds } from '../lib/worlds';
import { Avatar } from './ui';

// Home and the three worlds. Nothing else asks for attention.
export const mainItems = (user) => user.role === 'client' ? clientPages.slice(0, 5) : [homeTab(user.role), ...worlds(user.role, user.is_super),
  ...(user.role === 'professional' ? [{ label: 'Chat', to: '/professional/teamchat', icon: MessageSquare }] : [])];
export const activeItem = (user, path) => {
  const items = mainItems(user), exact = items.filter(i => isHere(path, i.to)).sort((a, b) => b.to.length - a.to.length)[0];
  return exact?.label || worldOf(user.role, user.is_super, path)?.label;
};

export const Sidebar = () => {
  const { user } = useAuth(), { panel, setPanel } = useWorkspace();
  const on = activeItem(user, useLocation().pathname);
  return (
    <nav className="rail" aria-label="Main">
      <Link to={homePath(user.role)} className="rail-logo" aria-label="Go to your home page"><div className="fm-logo-mark"/></Link>
      <div className="rail-items">
        {mainItems(user).map(p => <Link key={p.label} to={p.to} data-tour={`nav-${p.label.toLowerCase()}`} data-w={p.key} className={on === p.label ? 'active' : ''} aria-current={on === p.label ? 'page' : undefined}><p.icon size={24}/><span>{p.label}</span></Link>)}
        <button onClick={() => setPanel('command')}><Search size={24}/><span>Find</span></button>
        <button data-tour="menu" onClick={() => setPanel('menu')} aria-expanded={panel === 'menu'}><LayoutGrid size={24}/><span>Menu</span></button>
      </div>
      <button className="rail-me" onClick={() => setPanel('menu')} aria-label="Your account"><Avatar initials={user.avatar_initials || user.name?.[0] || '?'} size="md"/></button>
    </nav>
  );
};
