import {
  Activity, Archive, Briefcase, Building2, CalendarCheck, CalendarRange, CheckSquare, ClipboardList, DollarSign, Crew, Download, EyeOff, FileText, Film, Gauge, HardDrive, Home, LayoutDashboard, MapTrifold, MessageSquare, Orbit, Plugs, Receipt, Settings, Smartphone, Sun, Trello, TrendingUp, Users, Users2, Videos, Waves
} from './icons';

// Filmelo is three worlds. Every page lives in exactly one of them.
const tab = (label, to, icon) => ({ label, to, icon });
const WORK = (b, admin) => ({ key: 'work', label: 'Work', icon: Briefcase, to: `${b}/work`, pages: [
  tab('Today', `${b}/today`, Sun), tab('Tasks', `${b}/tasks`, CheckSquare), tab('Planner', `${b}/planner`, CalendarRange),
  tab('Posting', `${b}/posting`, CalendarCheck), tab('Posted', `${b}/posted`, Videos), tab('Projects', `${b}/projects`, Briefcase), tab('Files', `${b}/deliverables`, Film),
  tab('Trello', `${b}/trello`, Trello), tab('Drive', `${b}/drive`, HardDrive),
  ...(admin ? [tab('Brand map', `${b}/brand-map`, MapTrifold), tab('Client details', `${b}/clients`, Users), tab('Archive', `${b}/archive`, Archive)] : []),
] });
const TEAM = (b, admin) => ({ key: 'team', label: 'Team', icon: Crew, to: `${b}/crew`, pages: admin ? [
  tab('Team map', `${b}/team-map`, Orbit), tab('Team chat', `${b}/teamchat`, Users2), tab('Messages', `${b}/messages`, MessageSquare),
  tab('Daily reports', `${b}/dailyreports`, ClipboardList), tab('Team pay', `${b}/earnings`, DollarSign), tab('Logins', `${b}/team`, Users),
] : [tab('Team chat', `${b}/teamchat`, Users2), tab('Messages', `${b}/messages`, MessageSquare), tab('My day', `${b}/dailyreports`, ClipboardList), tab('My pay', `${b}/earnings`, DollarSign), tab('Reports', `${b}/reports`, FileText), tab('Settings', `${b}/settings`, Settings), tab('Get the app', '/get-app', Smartphone)] });
const ADMIN = (b, isSuper) => ({ key: 'admin', label: 'Admin', icon: Gauge, to: `${b}/control`, pages: [
  tab('Money', `${b}/overview`, LayoutDashboard), tab('Invoices', `${b}/invoices`, Receipt), tab('Accounting', `${b}/accounting`, Waves), tab('Sales', `${b}/sales`, TrendingUp),
  tab('Reports', `${b}/reports`, FileText), tab('Export', `${b}/export`, Download), tab('Activity', `${b}/activity`, Activity), tab('Settings', `${b}/settings`, Settings),
  ...(isSuper ? [tab('Private', `${b}/private`, EyeOff), tab('ORION', `${b}/orion`, Plugs)] : []), tab('Get the app', '/get-app', Smartphone),
] });
// Clients have a handful of pages and no worlds
const CLIENT = [tab('Home', '/client', Home), tab('Projects', '/client/projects', Briefcase), tab('Files', '/client/deliverables', Film), tab('Reports', '/client/reports', FileText), tab('Messages', '/client/messages', MessageSquare), tab('Invoices', '/client/invoices', Receipt), tab('Settings', '/client/settings', Settings), tab('Get the app', '/get-app', Smartphone)];

export const worlds = (role, isSuper) => role === 'admin' ? [WORK('/admin', true), TEAM('/admin', true), ADMIN('/admin', isSuper)] : role === 'professional' ? [WORK('/professional'), TEAM('/professional')] : [];
export const homePath = (role) => role === 'admin' ? '/admin' : role === 'professional' ? '/professional' : '/client';
export const homeTab = (role) => tab('Home', homePath(role), Home);
export const clientPages = CLIENT;
export const allPages = (role, isSuper) => role === 'client' ? CLIENT : [homeTab(role), ...worlds(role, isSuper).flatMap(w => [tab(w.label, w.to, w.icon), ...w.pages])];
export const isHere = (path, to) => to.split('/').length === 2 ? path === to : path === to || path.startsWith(`${to}/`);
const BRAND = /^\/(admin|professional)\/brands\//; // a brand's own page sits under Work
export const worldOf = (role, isSuper, path) => worlds(role, isSuper).find(w => (w.key === 'work' && BRAND.test(path)) || isHere(path, w.to) || w.pages.some(p => isHere(path, p.to)));
export const pageOf = (role, isSuper, path) => BRAND.test(path) ? { label: 'Brand' } : allPages(role, isSuper).filter(p => isHere(path, p.to)).sort((a, b) => b.to.length - a.to.length)[0];
export const roleLabels = { super: 'Super admin', admin: 'Admin portal', professional: 'Team portal', client: 'Client portal' };
