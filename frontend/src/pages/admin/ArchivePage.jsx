import { useEffect, useState } from 'react';
import { api } from '../../utils/api';
import { Briefcase, Building2 } from '../../lib/icons';
import { Spinner, fmtDate, plural, toast } from '../../components/ui';

// Brands and projects that ORION's replaced. Nothing here was deleted.
export const ArchivePage = () => {
  const [d, setD] = useState(null);
  const load = () => api.get('/brands/archive').then(setD).catch(e => toast.error(e.message));
  useEffect(() => { load(); }, []);
  const back = async (kind, i) => { try { await api.put(`/brands/archive/${kind}/${i.id}`, { archived: false }); toast.success(`${i.name} is back`); load(); } catch (e) { toast.error(e.message); } };
  if (!d) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <>
      <p style={{ margin: '0 .3rem 1rem' }}>{d.replaced_at ? `ORION’s brands replaced these on ${fmtDate(d.replaced_at)}. ` : ''}Nothing is deleted. Invoices, pay and client logins still work.</p>
      <div className="grid-2">{[['client', 'Brands', Building2, d.client], ['project', 'Projects', Briefcase, d.project]].map(([kind, title, Icon, list]) => (
        <section className="card" key={kind}><div className="card-header"><h2 className="card-title">{title}</h2></div>
          {list.length === 0 ? <p>None archived.</p> : list.map(i => <div className="private-row" key={i.id}><Icon size={20}/><div><b>{i.name}</b><small>{[i.note, i.open_tasks ? `${plural(i.open_tasks, 'open task')} with the team` : ''].filter(Boolean).join(' · ')}</small></div><button className="btn btn-secondary btn-sm" onClick={() => back(kind, i)}>Bring back</button></div>)}</section>))}</div>
    </>
  );
};
