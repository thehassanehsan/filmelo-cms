import { NavLink, Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, Briefcase, CheckSquare, FileText, Receipt,
  Activity, Settings, Building2, MessageSquare, HardDrive,
  ClipboardList, Film, Users2, TrendingUp, DollarSign, Network, Orbit, Waves, Download, Sun, CalendarRange, LayoutGrid, Smartphone, EyeOff
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { Avatar } from './ui';

const ADMIN_MAIN = [
  { label:'Today',         icon:Sun,             to:'/admin' },
  { label:'Clients',       icon:Building2,       to:'/admin/clients' },
  { label:'Projects',      icon:Briefcase,       to:'/admin/projects' },
  { label:'Board',         icon:CheckSquare,     to:'/admin/tasks' },
  { label:'Planner',       icon:CalendarRange,   to:'/admin/planner' },
  { label:'Deliverables',  icon:Film,            to:'/admin/deliverables' },
  { label:'Team map',      icon:Orbit,           to:'/admin/team-map' },
  { label:'Brand map',     icon:Network,         to:'/admin/brand-map' },
];
const ADMIN_REPORTS = [
  { label:'Reports',       icon:FileText,        to:'/admin/reports' },
  { label:'Daily Reports', icon:ClipboardList,   to:'/admin/dailyreports' },
  { label:'Invoices',      icon:Receipt,         to:'/admin/invoices' },
];
const ADMIN_COMMS = [
  { label:'Messages',      icon:MessageSquare,   to:'/admin/messages' },
  { label:'Team Chat',     icon:Users2,          to:'/admin/teamchat' },
  { label:'Google Drive',  icon:HardDrive,       to:'/admin/drive' },
];
const ADMIN_BUSINESS = [
  { label:'Overview',      icon:LayoutDashboard, to:'/admin/overview' },
  { label:'Sales Pipeline',icon:TrendingUp,      to:'/admin/sales' },
  { label:'Accounting',    icon:Waves,           to:'/admin/accounting' },
  { label:'Pro Earnings',  icon:DollarSign,      to:'/admin/earnings' },
];
const ADMIN_MANAGE = [
  { label:'Team',          icon:Users,           to:'/admin/team' },
  { label:'Activity',      icon:Activity,        to:'/admin/activity' },
  { label:'Monthly Export',icon:Download,        to:'/admin/export' },
  { label:'Settings',      icon:Settings,        to:'/admin/settings' },
  { label:'Get the app',   icon:Smartphone,      to:'/get-app' },
];

const PROF_NAV = [
  { label:'Today',         icon:Sun,             to:'/professional' },
  { label:'Projects',      icon:Briefcase,       to:'/professional/projects' },
  { label:'Board',         icon:CheckSquare,     to:'/professional/tasks' },
  { label:'Planner',       icon:CalendarRange,   to:'/professional/planner' },
  { label:'Deliverables',  icon:Film,            to:'/professional/deliverables' },
  { label:'Reports',       icon:FileText,        to:'/professional/reports' },
  { label:'Daily Reports', icon:ClipboardList,   to:'/professional/dailyreports' },
  { label:'My Earnings',   icon:DollarSign,      to:'/professional/earnings' },
  { label:'Messages',      icon:MessageSquare,   to:'/professional/messages' },
  { label:'Team Chat',     icon:Users2,          to:'/professional/teamchat' },
  { label:'Google Drive',  icon:HardDrive,       to:'/professional/drive' },
  { label:'Settings',      icon:Settings,        to:'/professional/settings' },
  { label:'Get the app',   icon:Smartphone,      to:'/get-app' },
];

const CLIENT_NAV = [
  { label:'Home',          icon:LayoutDashboard, to:'/client' },
  { label:'Projects',      icon:Briefcase,       to:'/client/projects' },
  { label:'Deliverables',  icon:Film,            to:'/client/deliverables' },
  { label:'Reports',       icon:FileText,        to:'/client/reports' },
  { label:'Invoices',      icon:Receipt,         to:'/client/invoices' },
  { label:'Messages',      icon:MessageSquare,   to:'/client/messages' },
  { label:'Settings',      icon:Settings,        to:'/client/settings' },
  { label:'Get the app',   icon:Smartphone,      to:'/get-app' },
];

export const roleLabels = { super:'Super admin', admin:'Admin portal', professional:'Team portal', client:'Client portal' };

export const navSections = (role, isSuper) =>
  role === 'admin' ? [
    { label:'Work',     items:ADMIN_MAIN },
    { label:'Reports',  items:ADMIN_REPORTS },
    { label:'Talk',     items:ADMIN_COMMS },
    { label:'Business', items:ADMIN_BUSINESS },
    { label:'Manage',   items: isSuper ? [...ADMIN_MANAGE, { label:'Private', icon:EyeOff, to:'/admin/private' }] : ADMIN_MANAGE },
  ] : [{ label:'', items: role === 'professional' ? PROF_NAV : CLIENT_NAV }];

export const homePath = (role) => role === 'admin' ? '/admin' : role === 'professional' ? '/professional' : '/client';
export const isHere = (path, to) => to.split('/').length === 2 ? path === to : path === to || path.startsWith(`${to}/`);

// The few places used every day. Everything else is one tap away in All.
const DAILY = {
  admin: ['/admin', '/admin/tasks', '/admin/planner', '/admin/team-map', '/admin/brand-map', '/admin/projects', '/admin/deliverables', '/admin/messages'],
  professional: ['/professional', '/professional/tasks', '/professional/planner', '/professional/projects', '/professional/deliverables', '/professional/dailyreports', '/professional/messages'],
  client: ['/client', '/client/projects', '/client/deliverables', '/client/reports', '/client/messages'],
};
const SHORT = { 'Daily Reports': 'Daily' };

export const Sidebar = () => {
  const { user } = useAuth();
  const { panel, setPanel } = useWorkspace();
  const loc = useLocation();
  const all = navSections(user.role).flatMap(s => s.items);
  const items = DAILY[user.role].map(to => all.find(i => i.to === to));
  const elsewhere = !items.some(i => isHere(loc.pathname, i.to));

  return (
    <nav className="rail" aria-label="Main">
      <Link to={homePath(user.role)} className="rail-logo" aria-label="Go to your home page"><div className="fm-logo-mark"/></Link>
      <div className="rail-items">
        {items.map(i => (
          <NavLink key={i.to} to={i.to} data-vt={i.to.endsWith('-map') ? 'mask' : undefined} end={i.to.split('/').length === 2} className={isHere(loc.pathname, i.to) ? 'active' : ''}>
            <i.icon size={21}/><span>{SHORT[i.label] || i.label}</span>
          </NavLink>
        ))}
        <button className={elsewhere ? 'active' : ''} onClick={() => setPanel('menu')} aria-expanded={panel === 'menu'}><LayoutGrid size={21}/><span>All</span></button>
      </div>
      <button className="rail-me" onClick={() => setPanel('menu')} aria-label="Your account"><Avatar initials={user.avatar_initials || user.name?.[0] || '?'} size="md"/></button>
    </nav>
  );
};
