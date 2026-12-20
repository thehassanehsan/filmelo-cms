import { Link, useLocation } from 'react-router-dom';
import { CheckSquare, Home, Menu, MessageSquare, Plus, Search, Trello, Videos } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { homePath, isHere } from '../../lib/worlds';
import { Avatar } from '../ui';

const here = (path, to, base) => (to === `${base}/messages` && path === `${base}/teamchat`) || to === base ? path === base : isHere(path, to) || (to === `${base}/work` && path.startsWith(`${base}/brands/`));
// Bottom bar on phones: pictures only, like the apps everyone already knows
export const FeedDock = () => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), path = useLocation().pathname, base = homePath(user.role), admin = user.role === 'admin';
  const item = (l, to, I) => { const on = here(path, to, base); return <Link key={l} to={to} data-tour={`nav-${l.toLowerCase()}`} className={on ? 'active' : ''} aria-current={on ? 'page' : undefined} aria-label={l}><I size={29} fill={on ? 'on' : 'none'}/></Link>; };
  return <nav className="ig-dock" aria-label="Main">{item('Home', base, Home)}{item('Brands', `${base}/work`, Search)}{admin ? <button data-tour="new" onClick={() => setPanel('create')} aria-label="New task"><span><Plus size={25} strokeWidth={2.6}/></span></button> : item('Tasks', `${base}/tasks`, CheckSquare)}{item('Posted', `${base}/posted`, Videos)}<button data-tour="menu" onClick={() => setPanel('menu')} aria-label="You and everything else"><Avatar initials={user.avatar_initials || '?'} size="sm"/></button></nav>;
};
// The same on a computer, with words
export const FeedSide = ({ mail }) => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), path = useLocation().pathname, base = homePath(user.role), admin = user.role === 'admin';
  const item = (l, to, I) => { const on = here(path, to, base); return <Link key={l} to={to} data-tour={`nav-${l.toLowerCase()}`} className={on ? 'active' : ''} aria-current={on ? 'page' : undefined}><I size={27} fill={on ? 'on' : 'none'}/><span>{l}</span>{l === 'Messages' && mail > 0 && <em className="side-count">{mail}</em>}</Link>; };
  return <nav className="ig-side" aria-label="Main"><Link to={base} className="ig-word">Filmelo</Link>{item('Home', base, Home)}<button onClick={() => setPanel('command')}><Search size={27}/><span>Search</span></button>{item('Brands', `${base}/work`, Trello)}{item('Posted', `${base}/posted`, Videos)}{item('Tasks', `${base}/tasks`, CheckSquare)}{item('Messages', `${base}/messages`, MessageSquare)}{admin && <button data-tour="new" onClick={() => setPanel('create')}><Plus size={27} strokeWidth={2.4}/><span>New task</span></button>}
    <Link to={admin ? `${base}/control` : `${base}/crew`} className="ig-me"><Avatar initials={user.avatar_initials || '?'} size="sm"/><span>{admin ? 'Admin' : 'My page'}</span></Link><button data-tour="menu" onClick={() => setPanel('menu')}><Menu size={27}/><span>More</span></button></nav>;
};
