import { Link, useLocation } from 'react-router-dom';
import { Search } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { clientPages, homePath, homeTab, isHere, placeOf, places } from '../lib/worlds';
import { Avatar } from './ui';

// The one list of places. Every menu in Filmelo is made from it.
export const mainItems = (user) => user.role === 'client' ? clientPages.slice(0, 5) : [homeTab(user.role), ...places(user)];
export const activeItem = (user, path) => path === homePath(user.role) ? 'Home' : placeOf(user, path)?.label || mainItems(user).find(i => i.to !== homePath(user.role) && isHere(path, i.to))?.label;

export const Sidebar = ({ mail }) => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), on = activeItem(user, useLocation().pathname);
  return (
    <nav className="rail" aria-label="Main">
      <Link to={homePath(user.role)} className="rail-logo" aria-label="Go to your home page"><div className="fm-logo-mark"/></Link>
      <div className="rail-items">
        {mainItems(user).map(p => <Link key={p.label} to={p.to} data-tour={`nav-${p.key || p.label.toLowerCase()}`} data-w={p.tone} className={on === p.label ? 'active' : ''} aria-current={on === p.label ? 'page' : undefined}><p.icon size={23}/><span>{p.label}</span>{p.key === 'messages' && mail > 0 && <em className="side-count">{mail}</em>}</Link>)}
        <button onClick={() => setPanel('command')}><Search size={23}/><span>Find</span></button>
      </div>
      <button className="rail-me" data-tour="menu" onClick={() => setPanel('menu')} aria-label="You, look and sign out"><Avatar initials={user.avatar_initials || user.name?.[0] || '?'} size="md"/></button>
    </nav>
  );
};
