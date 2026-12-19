import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useGet } from '../../lib/useGet';
import { Plus } from '../../lib/icons';
import { Few } from '../Fold';
import { TaskLine, isOpen } from '../TaskLine';
import { Avatar, Spinner } from '../ui';

// Each person like a chat: their face, what they are making, and a button to send them more
export const WhoIsOn = ({ tasks, base }) => {
  const { user } = useAuth(), { setPanel } = useWorkspace(), admin = user.role === 'admin', got = useGet(['/users']);
  if (!got) return <div className="center-pad"><Spinner/></div>;
  const open = tasks.filter(isOpen), team = (admin ? got[0] : [user]).filter(u => u.role !== 'client' && u.is_active !== false && !u.pending).map(p => ({ p, now: open.filter(t => t.assigned_to === p.id && t.status === 'in_progress'), rest: open.filter(t => t.assigned_to === p.id && t.status !== 'in_progress').length })).sort((a, b) => b.now.length - a.now.length || b.rest - a.rest);
  return <div className="ig-people">{team.map(({ p, now, rest }) => <section key={p.id} aria-label={p.name}><header><span className={`story-ring mini ${now.length ? '' : 'seen'}`}><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/></span><div><b>{p.name}</b><small>{now.length ? `${now.length} now` : 'Nothing started'}{rest ? `, ${rest} waiting` : ''}</small></div>{admin && <button className="ig-btn" onClick={() => setPanel({ create: { assigned_to: p.id } })} aria-label={`New task for ${p.name}`}><Plus size={17} strokeWidth={3}/> Task</button>}</header>
    {now.length > 0 && <Few n={3}>{now.map(t => <TaskLine key={t.id} t={t} who={false} stage={false}/>)}</Few>}</section>)}<Link className="ig-btn wide" to={`${base}/tasks`}>Every task</Link></div>;
};
