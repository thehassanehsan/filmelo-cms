import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Play, Timer } from '../lib/icons';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { clock, useWorkspace } from '../context/WorkspaceContext';
import { PostingPeek } from '../components/PostingPeek';
import { DueChip } from '../components/TaskCard';
import { Roll, Spinner, fmtCurrency, greeting, plural } from '../components/ui';
import { byPriority, dueDay, today, workDay } from '../lib/tasks';
import { pointOf, useTasks } from '../lib/useTasks';

const Clock = () => {
  const [t, setT] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setT(new Date()), 5000); return () => clearInterval(id); }, []);
  return (
    <div className="today-clock">
      <time>{t.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</time>
      <span>{t.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</span>
    </div>
  );
};

export const TodayPage = () => {
  const { user } = useAuth();
  const { setTaskId, startFocus, focus, focusLeft, setFocusOpen } = useWorkspace();
  const { tasks, loading, setStatus, plan } = useTasks();
  const [stats, setStats] = useState(() => (user.role === 'admin' && api.peek('/dashboard/stats')) || null);
  const isAdmin = user.role === 'admin';
  const base = isAdmin ? '/admin' : '/professional';
  const now = today();

  useEffect(() => {
    if (isAdmin) api.get('/dashboard/stats').then(setStats).catch(() => {});
    else api.get(`/tasks/earnings/${user.id}`).then(e => setStats({ earned: e.filter(t => t.status === 'done').reduce((s, t) => s + Number(t.earned || 0), 0) })).catch(() => {});
  }, [isAdmin, user.id]);

  // An admin with nothing assigned sees the whole team's day
  const mine = tasks.filter(t => t.assigned_to === user.id);
  const list = isAdmin && mine.length === 0 ? tasks : mine.length ? mine : tasks;
  const due = list.filter(t => workDay(t) && workDay(t) <= now);
  const open = due.filter(t => t.status !== 'done').sort(byPriority);
  const done = due.filter(t => t.status === 'done' && workDay(t) === now);
  const next = open[0];
  const ideas = list.filter(t => t.status !== 'done' && !open.includes(t)).sort(byPriority).slice(0, 3);
  const total = open.length + done.length;
  const late = open.filter(t => dueDay(t) && dueDay(t) < now).length;

  const numbers = !stats ? [] : isAdmin ? [
    ['Paid so far', fmtCurrency(stats.revenue), '/admin/overview', true],
    ['Open tasks', stats.open_tasks, '/admin/tasks'],
    ['Active projects', stats.active_projects, '/admin/projects'],
    ['Unpaid invoices', stats.pending_invoices, '/admin/invoices'],
  ] : [
    ['Earned', fmtCurrency(stats.earned), '/professional/earnings', true],
    ['Open tasks', list.filter(t => t.status !== 'done').length, '/professional/tasks'],
    ['In review', list.filter(t => t.status === 'review').length, '/professional/tasks'],
  ];

  if (loading) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <div className="today">
      <section className="today-hero">
        <Clock/>
        <p className="today-hi">{greeting(user.name)}</p>
        <h1>{open.length === 0
          ? <>Today is <span className="marker">clear.</span></>
          : <>{plural(open.length, 'thing')} <span className="marker">for today.</span></>}</h1>
        {next && (
          <div className="next-up">
            <small>Start here</small>
            <strong>{next.title}</strong>
            <span>{[next.client_name, next.project_title].filter(Boolean).join(' · ')}</span>
            {focus
              ? <button className="btn btn-primary" onClick={() => setFocusOpen(true)}><Timer size={17}/> Back to focus · {clock(focusLeft)}</button>
              : <button className="btn btn-primary" onClick={() => startFocus(next)}><Play size={16} fill="currentColor"/> Focus for 25 minutes</button>}
          </div>
        )}
      </section>

      <section className="card today-plan" aria-label="Today's plan">
        <div className="plan-head">
          <div><h2>Today’s plan</h2><p>{total === 0 ? 'Nothing planned yet.' : `${done.length} of ${total} done${late ? ` · ${late} late` : ''}`}</p></div>
          <svg viewBox="0 0 44 44" width="48" height="48" aria-hidden="true"><circle cx="22" cy="22" r="18" className="mini-track"/><circle cx="22" cy="22" r="18" className="mini-fill" strokeDasharray="113.1" strokeDashoffset={113.1 * (1 - (total ? done.length / total : 0))}/></svg>
        </div>
        <ul className="plan-list">
          <AnimatePresence initial={false}>
            {[...open, ...done].map(t => (
              <motion.li key={t.id} layout exit={{ opacity: 0, scale: .96 }} transition={{ type: 'spring', stiffness: 420, damping: 36 }} className={t.status === 'done' ? 'is-done' : ''}>
                <button className="tick" aria-pressed={t.status === 'done'} aria-label={t.status === 'done' ? `Reopen ${t.title}` : `Mark ${t.title} done`} onClick={e => setStatus(t, t.status === 'done' ? 'todo' : 'done', pointOf(e))}><Check size={14} strokeWidth={3.5}/></button>
                <button className="plan-open" onClick={() => setTaskId(t.id)}><strong>{t.title}</strong><span>{[t.client_name, t.project_title].filter(Boolean).join(' · ') || 'No project'}</span></button>
                <DueChip task={t}/>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
        {open.length < 4 && ideas.length > 0 && (
          <div className="ideas"><h3>Room for one more?</h3>
            {ideas.map(t => <button key={t.id} onClick={() => plan(t, now)}><span>{t.title}</span><em>Add to today</em></button>)}
          </div>
        )}
        <Link to={`${base}/planner`} className="btn btn-secondary">Plan the week <ArrowRight size={16}/></Link>
      </section>

      <PostingPeek base={base}/>

      {numbers.length > 0 && (
        <section className="strip" aria-label="Numbers">
          {numbers.map(([label, value, to, hot]) => <Link key={label} to={to} className={hot ? 'hot' : ''}><b><Roll value={value}/></b><span>{label}</span></Link>)}
        </section>
      )}
    </div>
  );
};
