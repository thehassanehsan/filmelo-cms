import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Briefcase, CheckSquare, DollarSign, Users, TrendingUp } from 'lucide-react';
import { api } from '../../utils/api';
import { Avatar, Badge, fmtCurrency, timeAgo, Hero, plural, Spinner, Roll } from '../../components/ui';
import { Bloom } from '../../components/Viz';
import { Art } from '../../components/Art';

const TASK = { done: ['Done', '--viz-done'], review: ['In review', '--viz-warm'], in_progress: ['In progress', '--viz-blue'], todo: ['To do', '--viz-idle'] };
const PROJECT = { active: ['Active', '--viz-done'], completed: ['Completed', '--viz-blue'], paused: ['Paused', '--viz-warm'], cancelled: ['Cancelled', '--viz-idle'] };
const groups = (map, rows) => Object.entries(map).map(([k, [label, color]]) => ({ label, color, count: Number((rows || []).find(r => r.status === k)?.count || 0) })).filter(g => g.count);

export const AdminDashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/stats').then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  const bloom = useMemo(() => stats && ({ tasks: groups(TASK, stats.tasks_by_status), projects: groups(PROJECT, stats.projects_by_status) }), [stats]);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}><Spinner size="spinner-lg" /></div>;
  if (!stats) return <p>Failed to load dashboard.</p>;


  return (
    <>
      <Hero
        art={<Art id="knot" size={280}/>}
        eyebrow="Overview"
        text={`Across ${plural(stats.active_projects, 'active project')} for ${plural(stats.active_clients, 'active client')}.`}
        actions={<>
          <Link to="/admin/tasks" className="btn btn-primary">Open the board</Link>
          <Link to="/admin/projects" className="btn btn-secondary">See projects</Link>
        </>}>
        {Number(stats.open_tasks) === 0
          ? <>Every task is <span className="marker">done.</span></>
          : <>{plural(stats.open_tasks, 'task')} still <span className="marker">in motion.</span></>}
      </Hero>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon purple"><Building2 size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={stats.active_clients}/></div>
            <div className="stat-label">Active Clients</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon blue"><Briefcase size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={stats.active_projects}/></div>
            <div className="stat-label">Active Projects</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon yellow"><CheckSquare size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={stats.open_tasks}/></div>
            <div className="stat-label">Open Tasks</div>
          </div>
        </div>
        <div className="stat-card takeover">
          <div className="stat-icon green"><DollarSign size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={fmtCurrency(stats.revenue)}/></div>
            <div className="stat-label">Total Revenue</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon orange"><TrendingUp size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={stats.pending_invoices}/></div>
            <div className="stat-label">Pending Invoices</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon purple"><Users size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={stats.team_members}/></div>
            <div className="stat-label">Team Members</div>
          </div>
        </div>
      </div>

      <div className="card bloom-card">
        <div className="card-header"><div><div className="card-title">Everything in bloom</div><div className="card-subtitle">Each dot is one real task. Touch it.</div></div><Link to="/admin/tasks" className="btn btn-ghost btn-sm">Open the board</Link></div>
        {bloom.tasks.length ? <Bloom groups={bloom.tasks} unit="tasks"/> : <p>No tasks yet.</p>}
      </div>
      <div className="overview-pair">
        <div className="card bloom-card small">
          <div className="card-header"><div className="card-title">Projects</div></div>
          {bloom.projects.length ? <Bloom groups={bloom.projects} unit="projects"/> : <p>No projects yet.</p>}
        </div>
        <Link to="/admin/team-map" data-vt="mask" className="card map-teaser"><Art id="knot" size={170}/><div><h3>See how it all connects</h3><p>People, brands and work on one map.</p></div></Link>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Recent Activity</div>
          <Link to="/admin/activity" className="btn btn-ghost btn-sm">View all</Link>
        </div>
        <div>
          {(stats.recent_activity || []).slice(0, 8).map(a => (
            <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.6rem 0', borderBottom: '1px solid var(--border)' }}>
              <Avatar initials={a.avatar_initials || a.user_name?.[0] || '?'} size="sm" />
              <div style={{ flex: 1 }}>
                <span style={{ color: 'var(--text)', fontSize: '0.82rem', fontWeight: 500 }}>{a.user_name || 'Unknown'}</span>
                <span style={{ color: 'var(--text3)', fontSize: '0.82rem' }}> {a.action?.replace(/_/g, ' ')}</span>
                {a.details?.title && <span style={{ color: 'var(--text2)', fontSize: '0.82rem' }}> — <em>{a.details.title}</em></span>}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text3)', flexShrink: 0 }}>{timeAgo(a.created_at)}</div>
            </div>
          ))}
          {!stats.recent_activity?.length && (
            <p style={{ color: 'var(--text3)', fontSize: '0.85rem', padding: '1rem 0' }}>No activity yet</p>
          )}
        </div>
      </div>
    </>
  );
};
