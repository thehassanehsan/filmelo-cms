import { useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  Activity, Archive, Briefcase, Building2, CalendarCheck, CalendarRange, CheckSquare, ClipboardList, DollarSign, Download, EyeOff, FileText, Film, HardDrive, LayoutDashboard, LayoutGrid, MapTrifold, MessageSquare, Network, Orbit, Plugs, Receipt, Settings, Smartphone, Sun, Trello, TrendingUp, Users, Users2, Videos, Wallet, Waves
} from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from './ui';

// Each place in the menu can hold a few related pages, shown as tabs at the top.
const place = (label, icon, base, ...tabs) => ({ label, icon, to: tabs[0].to, tabs, base });
const tab = (label, to, icon) => ({ label, to, icon });
const SETTINGS = (b, isSuper) => [tab('Settings', `${b}/settings`, Settings), ...(isSuper ? [tab('Private', `${b}/private`, EyeOff), tab('ORION', `${b}/orion`, Plugs)] : []), tab('Get the app', '/get-app', Smartphone)];

const ADMIN = (s) => { const b = '/admin'; return [
  place('Today', Sun, b, tab('Today', b, Sun)),
  place('Board', CheckSquare, b, tab('Board', `${b}/tasks`, CheckSquare)),
  place('Trello', Trello, b, tab('Trello', `${b}/trello`, Trello)),
  place('Posting', CalendarCheck, b, tab('Posting schedule', `${b}/posting`, CalendarCheck)),
  place('Brands', Building2, b, tab('Brands', `${b}/brands`, Building2), tab('Clients', `${b}/clients`, Users), tab('Videos', `${b}/videos`, Videos), tab('Archive', `${b}/archive`, Archive)),
  place('Maps', MapTrifold, b, tab('Brand map', `${b}/brand-map`, Network), tab('Team map', `${b}/team-map`, Orbit)),
  place('Planner', CalendarRange, b, tab('Planner', `${b}/planner`, CalendarRange)),
  place('Work', Briefcase, b, tab('Projects', `${b}/projects`, Briefcase), tab('Files', `${b}/deliverables`, Film), tab('Drive', `${b}/drive`, HardDrive)),
  place('Chat', MessageSquare, b, tab('Messages', `${b}/messages`, MessageSquare), tab('Team', `${b}/teamchat`, Users2)),
  place('Money', Wallet, b, tab('Overview', `${b}/overview`, LayoutDashboard), tab('Invoices', `${b}/invoices`, Receipt), tab('Accounting', `${b}/accounting`, Waves), tab('Sales', `${b}/sales`, TrendingUp), tab('Team pay', `${b}/earnings`, DollarSign)),
  place('Team', Users, b, tab('People', `${b}/team`, Users), tab('Daily reports', `${b}/dailyreports`, ClipboardList), tab('Activity', `${b}/activity`, Activity)),
  place('Reports', FileText, b, tab('Reports', `${b}/reports`, FileText), tab('Monthly export', `${b}/export`, Download)),
  place('Settings', Settings, b, ...SETTINGS(b, s)),
]; };
const PRO = () => { const b = '/professional'; return [
  place('Today', Sun, b, tab('Today', b, Sun)),
  place('Board', CheckSquare, b, tab('Board', `${b}/tasks`, CheckSquare)),
  place('Trello', Trello, b, tab('Trello', `${b}/trello`, Trello)),
  place('Posting', CalendarCheck, b, tab('Posting schedule', `${b}/posting`, CalendarCheck)),
  place('Brands', Building2, b, tab('Brands', `${b}/brands`, Building2), tab('Videos', `${b}/videos`, Videos)),
  place('Planner', CalendarRange, b, tab('Planner', `${b}/planner`, CalendarRange)),
  place('Work', Briefcase, b, tab('Projects', `${b}/projects`, Briefcase), tab('Files', `${b}/deliverables`, Film), tab('Drive', `${b}/drive`, HardDrive)),
  place('Chat', MessageSquare, b, tab('Messages', `${b}/messages`, MessageSquare), tab('Team', `${b}/teamchat`, Users2)),
  place('Reports', FileText, b, tab('Reports', `${b}/reports`, FileText), tab('My day', `${b}/dailyreports`, ClipboardList)),
  place('My pay', DollarSign, b, tab('My pay', `${b}/earnings`, DollarSign)),
  place('Settings', Settings, b, ...SETTINGS(b)),
]; };
const CLIENT = () => { const b = '/client'; return [
  place('Home', LayoutDashboard, b, tab('Home', b, LayoutDashboard)),
  place('Projects', Briefcase, b, tab('Projects', `${b}/projects`, Briefcase)),
  place('Files', Film, b, tab('Files', `${b}/deliverables`, Film)),
  place('Reports', FileText, b, tab('Reports', `${b}/reports`, FileText)),
  place('Invoices', Receipt, b, tab('Invoices', `${b}/invoices`, Receipt)),
  place('Chat', MessageSquare, b, tab('Messages', `${b}/messages`, MessageSquare)),
  place('Settings', Settings, b, ...SETTINGS(b)),
]; };
export const places = (role, isSuper) => role === 'admin' ? ADMIN(isSuper) : role === 'professional' ? PRO() : CLIENT();
export const placeOf = (list, path) => list.map(p => ({ p, n: Math.max(0, ...p.tabs.map(t => isHere(path, t.to) ? t.to.length : 0)) })).sort((x, y) => y.n - x.n).filter(x => x.n)[0]?.p;

export const roleLabels = { super:'Super admin', admin:'Admin portal', professional:'Team portal', client:'Client portal' };

// Every page, for search and links
export const navSections = (role, isSuper) => [{ label: '', items: places(role, isSuper).flatMap(p => p.tabs) }];

export const homePath = (role) => role === 'admin' ? '/admin' : role === 'professional' ? '/professional' : '/client';
export const isHere = (path, to) => to.split('/').length === 2 ? path === to : path === to || path.startsWith(`${to}/`);

export const Sidebar = () => {
  const { user } = useAuth();
  const { panel, setPanel } = useWorkspace();
  const here = placeOf(places(user.role, user.is_super), useLocation().pathname);
  const all = places(user.role, user.is_super), shown = all.filter(p => p.label !== 'Settings' && p.label !== 'Reports');
  return (
    <nav className="rail" aria-label="Main">
      <Link to={homePath(user.role)} className="rail-logo" aria-label="Go to your home page"><div className="fm-logo-mark"/></Link>
      <div className="rail-items">
        {shown.map(p => <Link key={p.label} to={p.to} className={here?.label === p.label ? 'active' : ''} aria-current={here?.label === p.label ? 'page' : undefined}><p.icon size={23}/><span>{p.label}</span></Link>)}
        <button className={here && !shown.some(p => p.label === here.label) ? 'active' : ''} onClick={() => setPanel('menu')} aria-expanded={panel === 'menu'}><LayoutGrid size={23}/><span>More</span></button>
      </div>
      <button className="rail-me" onClick={() => setPanel('menu')} aria-label="Your account"><Avatar initials={user.avatar_initials || user.name?.[0] || '?'} size="md"/></button>
    </nav>
  );
};

// The tabs of the place you are in
export const PlaceTabs = ({ place: p }) => {
  const path = useLocation().pathname;
  const row = useRef();
  useEffect(() => { const el = row.current?.querySelector('.active'); if (el) row.current.scrollLeft = el.offsetLeft - (row.current.clientWidth - el.offsetWidth) / 2; }, [path]);
  if (!p || p.tabs.length < 2) return null;
  return <nav ref={row} className="place-tabs" aria-label={p.label}>{p.tabs.map(t => <Link key={t.to} to={t.to} className={isHere(path, t.to) ? 'active' : ''} aria-current={isHere(path, t.to) ? 'page' : undefined}><t.icon size={17}/>{t.label}</Link>)}</nav>;
};
