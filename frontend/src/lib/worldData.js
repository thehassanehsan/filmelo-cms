import { useGet } from './useGet';
import { isOpen } from '../components/TaskLine';
import { useAuth } from '../context/AuthContext';

// Everything the three worlds show comes from the same few lists
export const useWorld = () => {
  const { user } = useAuth(), admin = user.role === 'admin';
  const got = useGet(['/tasks', '/projects', '/brands', '/users', '/deliverables', ...(admin ? ['/clients'] : [])]);
  if (!got) return null;
  const [tasks, projects, brands, users, files, clients = []] = got;
  const shownProjects = projects.map(p => { const list = tasks.filter(t => t.project_id === p.id); return { ...p, list, done: list.length - list.filter(isOpen).length }; });
  // Teammates with their own work, busiest first
  const people = users.filter(u => u.role !== 'client' && u.is_active !== false && !u.pending).map(u => { const list = tasks.filter(t => t.assigned_to === u.id); return { ...u, initials: u.avatar_initials || u.name?.[0] || '?', list, open: list.filter(isOpen), done: list.filter(t => !isOpen(t)) }; }).sort((a, b) => b.open.length - a.open.length || a.name.localeCompare(b.name));
  return { user, admin, base: admin ? '/admin' : '/professional', tasks, projects: shownProjects, brands, files, clients, people };
};
export const many = (n, one, more = `${one}s`) => `${n} ${n === 1 ? one : more}`;
export const brandOf = (w, name) => w.brands.find(b => b.name === name) || { name, id: null };
