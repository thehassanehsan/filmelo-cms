import { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import { Badge, PriorityBadge, Spinner, fmtDate, toast } from '../../components/ui';
import { TasksPage } from '../admin/TasksPage';
import { ReportsPage } from '../admin/ReportsPage';
import { SettingsPage } from '../admin/ActivityAndSettings';
import { EarningsPage } from '../EarningsPage';

export const ProfessionalTasksPage    = () => <TasksPage role="professional"/>;
export const ProfessionalReportsPage  = () => <ReportsPage readOnly={false}/>;
export const ProfessionalSettingsPage = () => <SettingsPage/>;
export const ProfessionalEarningsPage = () => <EarningsPage/>;

export const ProfessionalProjectsPage = () => {
  const [projects, setProjects] = useState([]);
  const [loading, setLoading]   = useState(true);
  useEffect(() => {
    api.get('/projects').then(setProjects).catch(e=>toast.error(e.message)).finally(()=>setLoading(false));
  }, []);
  if (loading) return <div style={{display:'flex',justifyContent:'center',paddingTop:'4rem'}}><Spinner size="spinner-lg"/></div>;
  return (
    <>
      <div className="page-header">
        <div className="page-header-left"><h1>My Projects</h1><p className="text-sm text-muted">{projects.length} project{projects.length === 1 ? '' : 's'}</p></div>
      </div>
      {projects.length===0
        ? <div className="card"><p style={{color:'var(--text3)',padding:'1rem'}}>No projects assigned yet.</p></div>
        : <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill, minmax(290px,1fr))',gap:'1rem'}}>
            {projects.map(p=>(
              <div key={p.id} className="card" style={{padding:'1.25rem'}}>
                <div style={{fontWeight:600,color:'var(--text)',marginBottom:'0.3rem'}}>{p.title}</div>
                {p.description&&<p style={{fontSize:'0.8125rem',marginBottom:'0.6rem',overflow:'hidden',display:'-webkit-box',WebkitLineClamp:2,WebkitBoxOrient:'vertical'}}>{p.description}</p>}
                {p.notes&&<div style={{fontSize:'0.8125rem',color:'var(--text3)',marginBottom:'0.6rem',background:'var(--surface2)',padding:'0.5rem 0.75rem',borderRadius:'var(--radius)'}}>{p.notes}</div>}
                <div style={{fontSize:'0.8125rem',color:'var(--text3)',marginBottom:'0.6rem'}}>{p.client_name||'Internal'}</div>
                <div style={{display:'flex',gap:'0.5rem',flexWrap:'wrap'}}>
                  <Badge status={p.status}/><PriorityBadge priority={p.priority}/>
                </div>
                {p.due_date&&<div style={{fontSize:'0.8125rem',color:'var(--text3)',marginTop:'0.6rem'}}>Due: {fmtDate(p.due_date)}</div>}
                {p.tags?.length>0&&<div style={{display:'flex',gap:'0.3rem',flexWrap:'wrap',marginTop:'0.5rem'}}>
                  {p.tags.map(tag=><span key={tag} style={{background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:99,padding:'1px 7px',fontSize:'0.8125rem',color:'var(--text3)'}}>{tag}</span>)}
                </div>}
              </div>
            ))}
          </div>
      }
    </>
  );
};
