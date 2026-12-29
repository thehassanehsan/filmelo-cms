import { Archive, Broadcast, Building2, Briefcase, Camera, CalendarCheck, CalendarRange, CheckSquare, ClipboardList, Crew, DollarSign, Download, EyeOff, FileText, Film, HardDrive, Home, LayoutDashboard, LayoutGrid, MapTrifold, MessageSquare, MindTree, MusicNotes, Orbit, Plugs, Receipt, Settings, Smartphone, Sun, Sword, Trello, TrendingUp, Activity, User, Users, Videos, Waves } from './icons';

// Where things live. Every thing has exactly one place; different ways to look at it are tabs inside that place.
// Anything that links to a page should send people to its one place, never build a second list of it somewhere else.
const tab = (label, to, icon) => ({ label, to, icon });
const place = (key, label, icon, tone, pages, more) => ({ key, label, icon, tone, pages, to: pages[0].to, also: [], ...more });
// The board is where work is chosen. Admins have it as a tab of Brands; for the team it is a place of its own, apart from their own tasks.
const BOTH = (b, admin) => [
  ...(admin ? [] : [place('board', 'Board', Trello, 'work', [tab('Board', `${b}/trello`, Trello)], { bar: true })]),
  place('brands', 'Brands', Briefcase, 'work', [tab('All', `${b}/work`, LayoutGrid), ...(admin ? [tab('Board', `${b}/trello`, Trello), tab('Map', `${b}/brand-map`, MapTrifold), tab('Contacts', `${b}/clients`, Building2)] : [])], { also: [`${b}/brands`, `${b}/projects`, `${b}/work-done`], bar: !!admin }),
  place('tasks', admin ? 'Tasks' : 'My tasks', CheckSquare, 'work', [tab('List', `${b}/tasks`, CheckSquare), tab('Week', `${b}/planner`, CalendarRange)]),
  place('shoots', 'Shoots', Camera, 'work', [tab('Shoots', `${b}/shoots`, Camera)]),
  place('posts', 'Posts', Videos, 'work', [tab('Coming', `${b}/posting`, CalendarCheck), tab('Posted', `${b}/posted`, Videos)]),
  place('files', 'Files', Film, 'work', [tab('Videos', `${b}/deliverables`, Film), tab('Drive', `${b}/drive`, HardDrive)]),
];
const CHAT = (b) => place('messages', 'Messages', MessageSquare, 'team', [tab('Messages', `${b}/messages`, MessageSquare)], { also: [`${b}/teamchat`] });
const ADMIN = (b, isSuper) => [...BOTH(b, true),
  place('team', 'Team', Crew, 'team', [tab('People', `${b}/crew`, Users), tab('Map', `${b}/team-map`, Orbit), tab('Logins', `${b}/team`, User), tab('Activity', `${b}/activity`, Activity)], { also: [`${b}/people`] }),
  CHAT(b),
  place('money', 'Money', DollarSign, 'admin', [tab('Overview', `${b}/overview`, LayoutDashboard), tab('Ads', `${b}/ads`, Broadcast), tab('Invoices', `${b}/invoices`, Receipt), tab('Team pay', `${b}/earnings`, DollarSign), tab('Accounting', `${b}/accounting`, Waves), tab('Sales', `${b}/sales`, TrendingUp)]),
  place('reports', 'Reports', FileText, 'admin', [tab('For clients', `${b}/reports`, FileText), tab('Team’s days', `${b}/dailyreports`, ClipboardList)]),
  place('settings', 'Settings', Settings, 'admin', [tab('You', `${b}/settings`, User), tab('Character', `${b}/character`, Sword), tab('Music', `${b}/music`, MusicNotes), tab('Opening film', `${b}/films`, Film), tab('Archive', `${b}/archive`, Archive), tab('Export', `${b}/export`, Download), ...(isSuper ? [tab('Private', `${b}/private`, EyeOff), tab('ORION', `${b}/orion`, Plugs)] : []), tab('Get the app', '/get-app', Smartphone)]),
];
const TEAM = (b) => [...BOTH(b), CHAT(b),
  place('pay', 'My pay', DollarSign, 'team', [tab('My pay', `${b}/earnings`, DollarSign)]),
  place('reports', 'Reports', FileText, 'team', [tab('My day', `${b}/dailyreports`, Sun), tab('For clients', `${b}/reports`, FileText)]),
  place('settings', 'Settings', Settings, 'team', [tab('You', `${b}/settings`, User), tab('Character', `${b}/character`, Sword), tab('Get the app', '/get-app', Smartphone)]),
];
const CLIENT = [tab('Home', '/client', Home), tab('Work done', '/client/work-done', MindTree), tab('Files', '/client/deliverables', Film), tab('Reports', '/client/reports', FileText), tab('Messages', '/client/messages', MessageSquare), tab('Projects', '/client/projects', Briefcase), tab('Invoices', '/client/invoices', Receipt), tab('Settings', '/client/settings', Settings), tab('Get the app', '/get-app', Smartphone)];

export const homePath = (role) => role === 'admin' ? '/admin' : role === 'professional' ? '/professional' : '/client';
export const homeTab = (role) => ({ ...tab('Home', homePath(role), Home), key: 'home' });
export const clientPages = CLIENT;
export const places = (user) => user.role === 'admin' ? ADMIN('/admin', user.is_super) : user.role === 'professional' ? TEAM('/professional') : [];
// On a phone these four sit in the bar, everything else is one tap away behind your picture
export const inBar = (p) => p.bar ?? ['home', 'brands', 'tasks', 'posts'].includes(p.key);
export const allPages = (user) => user.role === 'client' ? CLIENT : [homeTab(user.role), ...places(user).flatMap(p => p.pages.map((t, i) => ({ ...t, label: i === 0 ? p.label : p.key === 'tasks' || p.key === 'posts' || p.key === 'brands' || p.key === 'files' || p.key === 'team' ? `${p.label}: ${t.label}` : t.label, place: p.key })))];
export const isHere = (path, to) => to.split('/').length === 2 ? path === to : path === to || path.startsWith(`${to}/`);
export const placeOf = (user, path) => places(user).find(p => [...p.pages.map(t => t.to), ...p.also].some(to => isHere(path, to)));
export const roleLabels = { super: 'Super admin', admin: 'Admin portal', professional: 'Team portal', client: 'Client portal' };
