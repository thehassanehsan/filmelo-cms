import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, Building2, Eye, TrendingUp, Plugs, Users } from '../../lib/icons';
import { api, viewAsTeam } from '../../utils/api';
import { Art } from '../../components/Art';
import { Hero, Spinner, plural, toast } from '../../components/ui';

const GROUPS = [['user', 'People', Users, '/admin/team'], ['brand', 'Brands from ORION', Plugs, '/admin/brands'], ['client', 'Clients', Building2, '/admin/clients'], ['project', 'Projects', Briefcase, '/admin/projects'], ['deal', 'Deals', TrendingUp, '/admin/sales']];

// Super admin only
export const PrivatePage = () => {
  const [data, setData] = useState(null);
  const load = () => api.get('/private').then(setData).catch(e => toast.error(e.message));
  useEffect(() => { load(); }, []);
  const show = async (kind, item) => {
    try { await api.put(`/private/${kind}/${item.id}`, { hidden: false }); toast.success(`${item.name} is visible again`); load(); }
    catch (e) { toast.error(e.message); }
  };
  if (!data) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const total = GROUPS.reduce((s, [k]) => s + data[k].length, 0);
  return (
    <>
      <Hero art={<Art id="knot" size={260}/>} eyebrow="Only you can open this page"
        text="Private clients, projects, deals and people disappear for everyone else, along with their reports and activity."
        actions={<><button className="btn btn-primary" onClick={() => viewAsTeam(true)}><Eye size={17}/> See what others see</button><Link to="/admin/activity" className="btn btn-secondary">Manage activity</Link></>}>
        {total ? <>{plural(total, 'thing')} <span className="marker">kept private.</span></> : <>Nothing is <span className="marker">hidden.</span></>}
      </Hero>
      <div className="grid-2">
        {GROUPS.map(([kind, title, Icon, to]) => (
          <section className="card" key={kind}>
            <div className="card-header"><h2 className="card-title">{title}</h2><Link to={to} className="btn btn-ghost btn-sm">Open</Link></div>
            {data[kind].length === 0 ? <p>None. Use the eye on any {kind === 'user' ? 'person' : kind} to hide it.</p> : data[kind].map(i => (
              <div className="private-row" key={i.id}><Icon size={18}/><div><b>{i.name}</b>{i.note && <small>{i.note}</small>}</div><button className="btn btn-secondary btn-sm" onClick={() => show(kind, i)}>Show</button></div>))}
          </section>))}
      </div>
      <div className="card"><h2 className="card-title">Good to know</h2>
        <ul className="plain-list"><li>Everything is kept. Hiding never deletes anything, and {data.logs ? plural(data.logs, 'activity entry', 'activity entries') : 'no activity entries'} {data.logs === 1 ? 'is' : 'are'} limited right now.</li>
          <li>A hidden person can still sign in and work, and can message only you. On shared work, others read “Private” instead of the name.</li><li>Other admins don’t see a hidden person on the Team pay page, so their pay is yours to handle.</li>
          <li>Pay stays correct. Someone who worked on a private project still sees the amount, shown as “Private work”.</li>
          <li>Accounting entries, chats and daily reports are typed by hand, so private names written there stay visible.</li></ul></div>
    </>
  );
};
