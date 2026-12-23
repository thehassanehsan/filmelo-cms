import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Plus, Search, UserX } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { COLS, byPriority, dueDay } from '../../lib/tasks';
import { useGet } from '../../lib/useGet';
import { pointOf, useTasks } from '../../lib/useTasks';
import { WhoButton } from '../../components/Give';
import { Poster } from '../../components/feed/Poster';
import { dueWords, isLate, isOpen } from '../../components/TaskLine';
import { nextStep } from '../../components/TaskSheet';
import { Avatar, PrivateTag, Spinner } from '../../components/ui';

const N = 15, EMPTY = { todo: 'Nothing waiting.', in_progress: 'Nobody is on anything right now.', review: 'Nothing to look at.', done: 'Finished work lands here.' };
// Tap a person to see only their work; the tabs are the four stages
export const FeedTasks = () => {
  const { user } = useAuth(), { setTaskId, setPanel } = useWorkspace(), admin = user.role === 'admin', { tasks, all, loading, setStatus } = useTasks(), got = useGet(['/users', '/brands']), [who, setWho] = useState(null), [tab, setTab] = useState(null), [q, setQ] = useState(''), [n, setN] = useState(N), [params, setParams] = useSearchParams(), wanted = params.get('task');
  useEffect(() => { if (wanted) { setTaskId(wanted); setParams({}, { replace: true }); } }, [wanted, setParams, setTaskId]);
  if (loading || !got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const [users, brands] = got, open = tasks.filter(isOpen), team = admin ? users.filter(u => u.role !== 'client' && u.is_active !== false && !u.pending).map(u => ({ u, list: open.filter(t => t.assigned_to === u.id) })).sort((a, b) => b.list.filter(t => t.status === 'in_progress').length - a.list.filter(t => t.status === 'in_progress').length || b.list.length - a.list.length) : [], nobody = open.filter(t => !t.assigned_to).length;
  const find = q.trim().toLowerCase(), list = (find ? all : tasks).filter(t => (!who || (who === 'none' ? !t.assigned_to : t.assigned_to === who)) && (!find || [t.title, t.client_name, t.project_title, t.assignee_name].some(v => v?.toLowerCase().includes(find)))), count = (k) => list.filter(t => t.status === k).length, at = tab && (count(tab) || !find) ? tab : ['in_progress', 'review', 'todo', 'done'].find(count) || 'todo';
  const rows = list.filter(t => t.status === at).sort(at === 'done' ? (a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || '')) : (a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9') || byPriority(a, b)), pick = (id) => { setWho(who === id ? null : id); setTab(null); setN(N); }, chosen = team.find(x => x.u.id === who)?.u;
  return <div className="ig-tasks"><div className="search-bar"><Search size={18}/><input value={q} onChange={e => { setQ(e.target.value); setN(N); }} placeholder="Search tasks, brands or people" aria-label="Find a task"/></div>
    {admin && <h3 className="ig-by">Filter by person</h3>}{admin && <nav className="stories" aria-label="Whose tasks">{nobody > 0 && <button aria-pressed={who === 'none'} onClick={() => pick('none')}><span className="story-ring"><i><UserX size={27}/></i><em>{nobody}</em></span><small>No one yet</small></button>}{team.map(({ u, list: l }) => <button key={u.id} aria-pressed={who === u.id} onClick={() => pick(u.id)} aria-label={`${u.name}, ${l.length} open`}><span className={`story-ring ${l.some(t => t.status === 'in_progress') ? '' : 'seen'}`}><Avatar initials={u.avatar_initials || u.name[0]} size="lg"/>{l.length > 0 && <em>{l.length}</em>}</span><small>{u.name.split(' ')[0]}</small></button>)}</nav>}
    <div className="ig-tabs" role="group" aria-label="Stage">{COLS.map(c => <button key={c.key} aria-pressed={at === c.key} onClick={() => { setTab(c.key); setN(N); }}>{c.label}{count(c.key) > 0 && c.key !== 'done' && <b>{count(c.key)}</b>}</button>)}</div>
    {chosen && <button className="ig-btn main wide" onClick={() => setPanel({ create: { assigned_to: who } })}><Plus size={17} strokeWidth={3}/> New task for {chosen.name.split(' ')[0]}</button>}
    {rows.slice(0, n).map(t => { const b = brands.find(x => x.client_id && x.client_id === t.client_id), next = nextStep(t, admin), mine = admin || t.assigned_to === user.id; return <article key={t.id} className="ig-row"><button className="ig-row-main" disabled={!mine} onClick={() => setTaskId(t.id)} aria-label={`Open ${t.title}`}><Poster small brand={b} title="" seed={t.id}/><span><b>{t.title}</b><small className={isLate(t) ? 'late' : ''}>{[t.client_name || t.project_title, isOpen(t) && dueWords(t)].filter(Boolean).join(' · ')}</small><PrivateTag on={t.is_private}/></span></button><WhoButton t={t}/>{next && mine && <button className="ig-btn" data-quiet onClick={e => setStatus(t, next.to, pointOf(e))} aria-label={`${next.label}: ${t.title}`}>{next.to === 'done' ? <Check size={18} strokeWidth={3.2}/> : <ArrowRight size={18}/>}<span>{next.to === 'review' ? 'Send' : next.label}</span></button>}</article>; })}
    {rows.length > n && <button className="ig-btn wide" onClick={() => setN(n + N)}>Show more</button>}{!rows.length && <p className="ig-none">{find ? 'No task has those words.' : EMPTY[at]}</p>}</div>;
};
