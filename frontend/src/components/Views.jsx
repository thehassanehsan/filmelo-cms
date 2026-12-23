import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useFeed } from '../lib/look';
import { Briefcase, ListChecks, Trello, Users } from '../lib/icons';
import { isHere } from '../lib/worlds';

// The different ways to look at one thing, always in the same spot: right under the top bar
export const Views = ({ place }) => {
  const { pathname: path, search } = useLocation(), { user } = useAuth(), feed = useFeed(), tasks = place.key === 'tasks', split = tasks && !feed && user.role === 'admin', view = new URLSearchParams(search).get('view'), stage = view === 'stage', here = path === place.to;
  const mine = tasks && user.role !== 'admin' && [{ label: 'By brand', to: place.to, icon: Briefcase, on: here && !['list', 'stage'].includes(view) }, { label: 'List', to: `${place.to}?view=list`, icon: ListChecks, on: here && view === 'list' }, { label: 'By stage', to: `${place.to}?view=stage`, icon: Trello, on: here && stage }, ...place.pages.slice(1)];
  const list = mine || (split ? [{ label: 'By person', to: place.to, icon: Users, on: path === place.to && !stage }, { label: 'By stage', to: `${place.to}?view=stage`, icon: Trello, on: path === place.to && stage }, ...place.pages.slice(1)] : place.pages);
  return <nav className={`views n${list.length}`} data-tour="views" aria-label={`Ways to see ${place.label}`}>{list.map(t => { const on = t.on ?? isHere(path, t.to); return <Link key={t.to} to={t.to} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined} data-tour={`view-${t.label.toLowerCase().replace(/[^a-z]+/g, '-')}`}><t.icon size={19}/>{t.label}</Link>; })}</nav>;
};
