import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Briefcase, FileText, Film, Image, Play } from '../../lib/icons';
import { tally } from '../../lib/workdone';
import { api } from '../../utils/api';
import { Art } from '../../components/Art';
import { artFor } from '../../lib/art';
import { Badge, Modal, Spinner, fmtDate, toast, EmptyState, Roll, Hero, greeting, plural } from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { SettingsPage } from '../admin/ActivityAndSettings';
import { ReportsPage } from '../admin/ReportsPage';
import { useGet } from '../../lib/useGet';
import { onColor } from '../../lib/color';
import { prettyDay } from '../../lib/tasks';
import { Still } from '../../components/DriveVideo';
import { DeliverableDetail, DeliverablesPage } from '../DeliverablesPage';

export const ClientDashboard = () => {
  const { user } = useAuth();
  const [data, setData]   = useState(null);
  const [loading, setLoading] = useState(true), [work, setWork] = useState(() => api.peek('/work/mine'));

  useEffect(() => {
    api.get('/work/mine').then(setWork).catch(() => {});
    api.get('/dashboard/client')
      .then(setData)
      .catch(e => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return (
    <div style={{ display:'flex', justifyContent:'center', paddingTop:'4rem' }}>
      <Spinner size="spinner-lg"/>
    </div>
  );
  if (!data) return null;

  const activeProjects  = (data.projects || []).filter(p => p.status === 'active').length;
  const recentReports   = (data.reports  || []).length;

  return (
    <>
      <Hero
        art={<Art id={artFor(data.client)} size={300}/>}
        eyebrow={greeting(user?.name)}
        text={data.client ? `Everything we are making for ${data.client.company_name}.` : undefined}
        actions={<>
          <Link to="/client/deliverables" className="btn btn-primary">Review deliverables</Link>
          <Link to="/client/messages" className="btn btn-secondary">Message us</Link>
        </>}>
        {activeProjects === 0
          ? <>Your projects, <span className="marker">all here.</span></>
          : <>{plural(activeProjects, 'project')} <span className="marker">under way.</span></>}
      </Hero>

      {work?.topics.length > 0 && (n => <Link to="/client/work-done" className="wd-home"><h2>Everything we’ve made for you</h2>{[[n.topics, 'pieces of work'], [n.docs, 'documents'], [n.videos, 'videos'], [n.designs, 'designs']].filter(x => x[0]).map(([v, l]) => <span key={l}><b>{v}</b><small>{l}</small></span>)}<ArrowRight size={26}/></Link>)(tally(work.topics, work.client.name))}

      <div className="stats-grid" style={{ marginBottom:'1.75rem' }}>
        <div className="stat-card">
          <div className="stat-icon blue"><Briefcase size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={activeProjects}/></div>
            <div className="stat-label">Active Projects</div>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon teal"><FileText size={18}/></div>
          <div className="stat-info">
            <div className="stat-value"><Roll value={recentReports}/></div>
            <div className="stat-label">Reports</div>
          </div>
        </div>
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header"><div className="card-title">My Projects</div></div>
          {!(data.projects?.length)
            ? <p style={{ color:'var(--text3)', fontSize:'0.85rem' }}>No projects yet.</p>
            : data.projects.map(p => (
              <div key={p.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start', padding:'0.65rem 0', borderBottom:'1px solid var(--border)' }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontWeight:500, color:'var(--text)', fontSize:'0.875rem', marginBottom:'0.15rem' }}>{p.title}</div>
                  {p.description && <div style={{ fontSize:'0.8125rem', color:'var(--text3)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{p.description}</div>}
                  {p.due_date && <div style={{ fontSize:'0.8125rem', color:'var(--text3)' }}>Due: {fmtDate(p.due_date)}</div>}
                </div>
                <Badge status={p.status}/>
              </div>
            ))
          }
        </div>

        <div className="card">
          <div className="card-header"><div className="card-title">Recent Reports</div></div>
          {!(data.reports?.length)
            ? <p style={{ color:'var(--text3)', fontSize:'0.85rem' }}>No published reports yet.</p>
            : data.reports.map(r => (
              <div key={r.id} style={{ display:'flex', justifyContent:'space-between', alignItems:'center', padding:'0.65rem 0', borderBottom:'1px solid var(--border)' }}>
                <div>
                  <div style={{ fontWeight:500, color:'var(--text)', fontSize:'0.875rem' }}>{r.title}</div>
                  <div style={{ fontSize:'0.8125rem', color:'var(--text3)', textTransform:'capitalize' }}>{r.type} · {fmtDate(r.created_at)}</div>
                </div>
                <Badge status={r.status}/>
              </div>
            ))
          }
        </div>
      </div>
    </>
  );
};

// The projects they were given, with the videos inside. A finished one plays right here.
const SAY = { making: 'Being made', ready: 'Ready to watch', posted: 'Posted' };
const VideoTile = ({ v, onOpen }) => { const say = v.stage === 'posted' && v.posted_on ? `Posted ${prettyDay(v.posted_on, { day: 'numeric', month: 'short' })}` : v.stage === 'ready' && !v.video_link ? 'Finished' : SAY[v.stage], can = !!v.video_link;
  return <li className={`cv-tile is-${v.stage}`}><button type="button" disabled={!can} onClick={onOpen} aria-label={can ? `Watch ${v.title}, ${say}` : undefined}><span className="cv-pic">{can ? <Still link={v.video_link} kind={v.kind}/> : <span className="still">{v.kind === 'static' ? <Image size={38}/> : <Film size={38}/>}</span>}{can && v.kind !== 'static' && <i><Play size={22} fill="currentColor"/></i>}</span><b>{v.title}</b><small>{say}</small></button>{v.post_url && <a href={v.post_url} target="_blank" rel="noopener noreferrer">See it on Instagram</a>}</li>; };
export const ClientProjectsPage = () => {
  const got = useGet(['/projects']), [open, setOpen] = useState(null);
  const watch = async (v) => { try { setOpen(await api.get(`/deliverables/${v.file_id}`)); } catch (e) { toast.error(e.message); } };
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const projects = got[0];
  return <><div className="page-header"><div className="page-header-left"><h1>My Projects</h1><p className="text-sm text-muted">{plural(projects.length, 'project')}</p></div></div>
    {!projects.length && <div className="card"><EmptyState icon={<div className="empty-state-icon"><Briefcase size={24}/></div>} title="No projects yet" description="Your projects appear here as soon as we share them with you."/></div>}
    <div className="cv">{projects.map(p => { const l = p.videos || [], n = l.filter(v => v.stage !== 'making').length, color = p.client_color || '#3A4254'; return <section key={p.id} className="cv-project" aria-label={p.title} style={{ '--b': color, '--on-b': onColor(color) }}>
      <header><div><h2>{p.title}</h2>{p.client_name && <p>{p.client_name}</p>}</div>{l.length > 0 && <strong>{n}<small> of {l.length} ready</small></strong>}</header>
      {l.length > 0 && <div className="cv-bar" aria-hidden="true"><i style={{ width: `${n / l.length * 100}%` }}/></div>}
      {(p.description || p.due_date) && <div className="cv-about">{p.description && <p>{p.description}</p>}{p.due_date && <small>Due {fmtDate(p.due_date)}</small>}</div>}
      {l.length ? <ul>{l.map(v => <VideoTile key={v.id} v={v} onOpen={() => watch(v)}/>)}</ul> : <p className="cv-none">Videos appear here as we share them.</p>}</section>; })}</div>
    <Modal open={!!open} onClose={() => setOpen(null)} title={open?.title} size="modal-lg">{open && <DeliverableDetail deliverable={open}/>}</Modal></>;
};

// Client invoices — show status only, no amounts
export const ClientInvoicesPage = () => {
  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading]   = useState(true);

  useEffect(() => {
    api.get('/invoices').then(setInvoices).catch(() => {}).finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ display:'flex', justifyContent:'center', paddingTop:'3rem' }}><Spinner/></div>;

  return (
    <>
      <div className="page-header">
        <div className="page-header-left"><h1>Invoices</h1></div>
      </div>
      <div className="card" style={{ padding:0 }}>
        {invoices.length === 0
          ? <EmptyState icon={<div className="empty-state-icon"><FileText size={24}/></div>} title="No invoices" description="Your invoices will appear here." />
          : <div className="table-wrap">
              <table>
                <thead><tr><th>Invoice #</th><th>Status</th><th>Issued</th><th>Due Date</th></tr></thead>
                <tbody>
                  {invoices.map(i => (
                    <tr key={i.id}>
                      <td style={{ fontFamily:'var(--font-display)', fontSize:'0.85rem', fontWeight:600 }}>{i.invoice_number}</td>
                      <td><Badge status={i.status}/></td>
                      <td style={{ fontSize:'0.8125rem', color:'var(--text3)' }}>{fmtDate(i.issued_date)}</td>
                      <td style={{ fontSize:'0.8125rem', color:'var(--text3)' }}>{fmtDate(i.due_date)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
        }
      </div>
    </>
  );
};

export const ClientReportsPage      = () => <ReportsPage readOnly={true}/>;
export const ClientDeliverablesPage = () => <DeliverablesPage readOnly={true}/>;
export const ClientSettingsPage     = () => <SettingsPage/>;
