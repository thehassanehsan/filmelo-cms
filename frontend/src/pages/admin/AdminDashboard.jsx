import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Building2, Briefcase, CheckSquare, DollarSign, Users, TrendingUp } from 'lucide-react';
import { api } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { Avatar, Badge, fmtCurrency, timeAgo, Hero, greeting, plural, Spinner, Roll } from '../../components/ui';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

// Same colour for the same status everywhere
const STATUS_COLORS = { todo: 'var(--text4)', in_progress: 'var(--info)', review: 'var(--warn)', done: 'var(--ok)' };

export const AdminDashboard = () => {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/dashboard/stats').then(setStats).catch(console.error).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ display: 'flex', justifyContent: 'center', paddingTop: '4rem' }}><Spinner size="spinner-lg" /></div>;
  if (!stats) return <p>Failed to load dashboard.</p>;

  const taskData = (stats.tasks_by_status || []).map(r => ({ name: r.status.replace('_', ' '), value: Number(r.count), color: STATUS_COLORS[r.status] }));
  const projectData = (stats.projects_by_status || []).map(r => ({ name: r.status, count: Number(r.count) }));

  return (
    <>
      <Hero
        eyebrow={greeting(user?.name)}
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

      <div className="grid-2" style={{ marginBottom: '1.25rem' }}>
        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Projects by Status</div>
              <div className="card-subtitle">Current project distribution</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={projectData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" />
              <XAxis dataKey="name" tick={{ fill: 'var(--text3)', fontSize: 13 }} axisLine={false} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: 'var(--text3)', fontSize: 13 }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 12 }} />
              <Bar dataKey="count" fill="var(--accent)" radius={[10,10,4,4]} maxBarSize={64} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="card">
          <div className="card-header">
            <div>
              <div className="card-title">Tasks by Status</div>
              <div className="card-subtitle">Current workload overview</div>
            </div>
          </div>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={taskData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value" paddingAngle={3}>
                {taskData.map(d => <Cell key={d.name} fill={d.color} stroke="none" />)}
              </Pie>
              <Tooltip contentStyle={{ background: 'var(--surface2)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--text)', fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'center', marginTop: '-0.5rem' }}>
            {taskData.map(d => (
              <div key={d.name} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.8125rem', color: 'var(--text2)' }}>
                <div style={{ width: 8, height: 8, borderRadius: 2, background: d.color }} />
                {d.name} ({d.value})
              </div>
            ))}
          </div>
        </div>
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
