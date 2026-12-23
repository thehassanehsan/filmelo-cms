import { Link, useLocation } from 'react-router-dom';
import { Menu, Plus, Search } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { homePath, inBar } from '../../lib/worlds';
import { activeItem, mainItems } from '../Sidebar';
import { Avatar } from '../ui';

// Bottom bar on phones: pictures only, like the apps everyone already knows
export const FeedDock = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), on = activeItem(user, useLocation().pathname);
  const links = mainItems(user).filter(inBar).map(p => { const here = on === p.label; return <Link key={p.key} to={p.to} data-tour={`nav-${p.key}`} className={here ? 'active' : ''} aria-current={here ? 'page' : undefined} aria-label={p.label}><p.icon size={28} fill={here ? 'on' : 'none'}/></Link>; });
  if (user.role === 'admin') links.splice(3, 0, <button key="+" data-tour="new" onClick={() => setPanel('create')} aria-label="New task, project or brand"><span><Plus size={25} strokeWidth={2.6}/></span></button>);
  return <nav className="ig-dock" aria-label="Main">{links}<button data-tour="menu" onClick={() => setPanel('menu')} aria-label="You and the other places"><Avatar initials={user.avatar_initials || '?'} size="sm"/></button></nav>;
};
// The same on a computer, with words
export const FeedSide = ({ mail }) => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), on = activeItem(user, useLocation().pathname);
  return <nav className="ig-side" aria-label="Main"><Link to={homePath(user.role)} className="ig-word">Filmelo</Link>{user.role === 'admin' && <button className="side-new" data-tour="new" onClick={() => setPanel('create')}><Plus size={22} strokeWidth={2.8}/><span>New</span></button>}
    {mainItems(user).map(p => { const here = on === p.label; return <Link key={p.key} to={p.to} data-tour={`nav-${p.key}`} className={here ? 'active' : ''} aria-current={here ? 'page' : undefined}><p.icon size={26} fill={here ? 'on' : 'none'}/><span>{p.label}</span>{p.key === 'messages' && mail > 0 && <em className="side-count">{mail}</em>}</Link>; })}
    <button onClick={() => setPanel('command')}><Search size={26}/><span>Search</span></button><button className="ig-me" data-tour="menu" onClick={() => setPanel('menu')}><Avatar initials={user.avatar_initials || '?'} size="sm"/><span>{user.name.split(' ')[0]}</span><Menu size={20}/></button></nav>;
};
