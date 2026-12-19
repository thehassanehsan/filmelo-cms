import { useState } from 'react';
import { Few, Line } from './Fold';
import { PostLine } from './PostLine';
import { api } from '../utils/api';
import { useGet } from '../lib/useGet';
import { Avatar, Spinner, toast } from './ui';

export const Wait = () => <div className="center-pad"><Spinner size="spinner-lg"/></div>;
const FILE = { draft: 'Draft', review: 'In review', revision: 'Needs changes', final: 'Final' };

// What has gone out lately
export const Posted = ({ brand, n = 5 }) => {
  const got = useGet([`/posts${brand ? `?brand=${brand}` : ''}`]);
  if (!got) return <Spinner/>;
  const { posts, brands } = got[0];
  return <Few n={n} empty="Posts appear here once ORION has read Instagram.">{posts.slice(0, 20).map(p => <PostLine key={p.id} p={p} brand={brand ? null : brands.find(b => b.id === p.brand_id)}/>)}</Few>;
};

export const FileLines = ({ list, base, n = 5 }) => <Few n={n} empty="No files yet.">{list.map(f => <Line key={f.id} to={`${base}/deliverables`} name={f.title} note={[f.client_name || f.project_title, FILE[f.status] || f.status].filter(Boolean).join(' · ')}/>)}</Few>;

// Who may open this client. Giving someone a task opens it too, for as long as the task is open.
export const ClientTeam = ({ c, people }) => {
  const [on, setOn] = useState(() => new Set(c.people || []));
  const flip = async (p) => { const add = !on.has(p.id), next = new Set(on); add ? next.add(p.id) : next.delete(p.id); setOn(next); try { await api.put(`/clients/${c.id}/people`, { user_id: p.id, on: add }); } catch (e) { setOn(on); toast.error(e.message); } };
  return <><p className="quiet">Tap to add or remove someone. People with an open task here can always see it.</p><div className="picks wrap">{people.map(p => <button key={p.id} className="pick-who" aria-pressed={on.has(p.id) || p.open.some(t => t.client_name === c.company_name)} disabled={!on.has(p.id) && p.open.some(t => t.client_name === c.company_name)} onClick={() => flip(p)}><Avatar initials={p.initials} size="lg"/><span>{p.name.split(' ')[0]}</span></button>)}</div></>;
};
