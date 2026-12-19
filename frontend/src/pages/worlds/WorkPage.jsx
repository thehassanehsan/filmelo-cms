import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Fold, Folds, Few, Line, Meter, Tools } from '../../components/Fold';
import { TaskLine, byDue, isLate, isOpen } from '../../components/TaskLine';
import { BrandFace } from '../../components/BrandFace';
import { PostLine } from '../../components/PostLine';
import { PostCard } from '../../components/PostCard';
import { api } from '../../utils/api';
import { Avatar, PrivateTag, Spinner, toast } from '../../components/ui';
import { COLS, addDays, dueDay, dueLabel, prettyDay, today } from '../../lib/tasks';
import { doneCount, usePosting } from '../../lib/posting';
import { many, useWorld } from '../../lib/worldData';
import { useGet } from '../../lib/useGet';
import { useAuth } from '../../context/AuthContext';
import { worlds } from '../../lib/worlds';

const Wait = () => <div className="center-pad"><Spinner size="spinner-lg"/></div>;
const FILE = { draft: 'Draft', review: 'In review', revision: 'Needs changes', final: 'Final' };

// Tasks, one stage at a time
export const TaskStages = ({ list, base, who = true, brand = true }) => {
  const count = (k) => list.filter(t => t.status === k).length;
  const [at, setAt] = useState(() => ['in_progress', 'review', 'todo'].find(count) || 'todo');
  return <><div className="stages" role="group" aria-label="Stage">{COLS.map(c => <button key={c.key} aria-pressed={at === c.key} onClick={() => setAt(c.key)}>{c.label}<b>{count(c.key)}</b></button>)}</div>
    <Few key={at} n={6} empty={`Nothing in ${COLS.find(c => c.key === at).label.toLowerCase()}.`}>{list.filter(t => t.status === at).sort(byDue).map(t => <TaskLine key={t.id} t={t} base={base} who={who} brand={brand} stage={false}/>)}</Few></>;
};

export const ProjectLines = ({ list, base, n = 6, brand = true }) => <Few n={n} empty="No projects yet.">{list.map(p => (
  <Line key={p.id} name={p.title} late={p.list.some(isLate)} end={<Meter done={p.done} total={p.list.length}/>}
    note={[brand && p.client_name, dueDay(p) && `due ${dueLabel(dueDay(p)).replace(/^T/, 't')}`].filter(Boolean).join(' · ')}>
    <Few n={8} empty="Nothing inside yet.">{[...p.list].sort((a, b) => isOpen(b) - isOpen(a)).map(t => <TaskLine key={t.id} t={t} base={base} brand={false}/>)}</Few></Line>))}</Few>;

// The next day with posts still to finish
export const NextPosts = ({ brands, days = 8 }) => {
  const { data, save, load } = usePosting(today(), days);
  if (!data) return <Spinner/>;
  const slots = data.slots.filter(s => s.status !== 'skipped' && s.planned && brands.some(b => b.id === s.brand_id));
  const all = [...new Set(slots.map(s => s.date))], one = brands.length === 1;
  if (!all.length) return <p className="quiet">No posts planned for the next week.</p>;
  return (one ? all : all.slice(0, 2)).map(d => { const list = slots.filter(s => s.date === d); return <div key={d} className="day-group">{!one && <h3>{d === today() ? 'Today' : d === addDays(today(), 1) ? 'Tomorrow' : prettyDay(d, { weekday: 'long', day: 'numeric', month: 'short' })}<span>{list.filter(s => doneCount(s, data.checklist) === data.checklist.length).length} of {list.length} ready</span></h3>}
    <Few n={one ? 3 : 5}>{list.map(s => <PostCard key={s.brand_id} slot={s} brand={brands.find(b => b.id === s.brand_id)} steps={data.checklist} save={save} reload={load} showDay={one}/>)}</Few></div>; });
};

// What has gone out lately
export const Posted = ({ brand, n = 5 }) => {
  const got = useGet([`/posts${brand ? `?brand=${brand}` : ''}`]);
  if (!got) return <Spinner/>;
  const { posts, brands } = got[0];
  return <Few n={n} empty="Posts appear here once ORION has read Instagram.">{posts.slice(0, 20).map(p => <PostLine key={p.id} p={p} brand={brand ? null : brands.find(b => b.id === p.brand_id)}/>)}</Few>;
};

export const FileLines = ({ list, base, n = 5 }) => <Few n={n} empty="No files yet.">{list.map(f => <Line key={f.id} to={`${base}/deliverables`} name={f.title} note={[f.client_name || f.project_title, FILE[f.status] || f.status].filter(Boolean).join(' · ')}/>)}</Few>;

export const WorkPage = () => {
  const w = useWorld(), { user } = useAuth();
  if (!w) return <Wait/>;
  const { base, admin, tasks, projects, brands, files, clients } = w, open = tasks.filter(isOpen), live = projects.filter(p => p.status !== 'completed' && p.status !== 'done');
  const rows = admin ? clients.map(c => ({ id: c.id, name: c.company_name, to: `${base}/work/${c.id}`, face: brands.find(b => b.client_id === c.id) || { ...c, name: c.company_name }, priv: c.is_private })) : brands.map(b => ({ id: b.id, name: b.name, to: `${base}/brands/${b.id}`, face: b }));
  return (
    <div className="world"><h1>Work</h1>
      <Folds start="clients">
        <Fold id="clients" label={admin ? 'Clients' : 'Brands'} count={rows.length} hint="Their brands, projects and posts">
          <Few n={8} empty="Clients appear here once you add one.">{rows.map(r => { const ps = live.filter(p => p.client_id === r.id || p.client_name === r.name).length, n = open.filter(t => t.client_name === r.name).length; return <Line key={r.id} to={r.to} face={<BrandFace brand={r.face} size={48}/>} name={<>{r.name} <PrivateTag on={r.priv}/></>} note={[many(ps, 'project'), n ? `${n} open` : 'all done'].join(' · ')}/>; })}</Few></Fold>
        <Fold id="projects" label="Projects" count={live.length} hint="Tap one to see every video in it" all={['All projects', `${base}/projects`]}><ProjectLines list={live} base={base}/></Fold>
        <Fold id="posting" label="Posting" hint="The next posts and their checklists" all={['The whole week', `${base}/posting`]}><NextPosts brands={brands}/></Fold>
        <Fold id="posted" label="Posted" hint="Everything that has gone out" all={['All posts by month', `${base}/posted`]}><Posted/></Fold>
        <Fold id="tasks" label="Tasks" count={open.length} hint="One stage at a time" all={['All tasks', `${base}/tasks`]}><TaskStages list={tasks} base={base}/></Fold>
        <Fold id="files" label="Files" count={files.length} hint="Finished videos and designs" all={['All files', `${base}/deliverables`]}><FileLines list={files} base={base}/></Fold>
        <Fold id="more" label="More" hint="Today, planner, Trello, maps"><Tools pages={worlds(user.role, user.is_super)[0].pages.filter(p => !/\/(tasks|projects|posting|posted|deliverables)$/.test(p.to))}/></Fold>
      </Folds></div>
  );
};

// Who may open this client. Giving someone a task opens it too, for as long as the task is open.
const ClientTeam = ({ c, people }) => {
  const [on, setOn] = useState(() => new Set(c.people || []));
  const flip = async (p) => { const add = !on.has(p.id), next = new Set(on); add ? next.add(p.id) : next.delete(p.id); setOn(next); try { await api.put(`/clients/${c.id}/people`, { user_id: p.id, on: add }); } catch (e) { setOn(on); toast.error(e.message); } };
  return <><p className="quiet">Tap to add or remove someone. People with an open task here can always see it.</p><div className="picks wrap">{people.map(p => <button key={p.id} className="pick-who" aria-pressed={on.has(p.id) || p.open.some(t => t.client_name === c.company_name)} disabled={!on.has(p.id) && p.open.some(t => t.client_name === c.company_name)} onClick={() => flip(p)}><Avatar initials={p.initials} size="lg"/><span>{p.name.split(' ')[0]}</span></button>)}</div></>;
};

// One client: their brands, then everything being made for them
export const ClientFile = () => {
  const w = useWorld(), { id } = useParams();
  if (!w) return <Wait/>;
  const c = w.clients.find(x => x.id === id), { base } = w;
  if (!c) return <div className="world"><p className="quiet">This client is no longer here.</p><Link className="btn btn-secondary" to={`${base}/work`}>Back to Work</Link></div>;
  const brands = w.brands.filter(b => b.client_id === id), projects = w.projects.filter(p => p.client_id === id), tasks = w.tasks.filter(t => projects.some(p => p.id === t.project_id)), files = w.files.filter(f => f.client_id === id || projects.some(p => p.id === f.project_id));
  const open = tasks.filter(isOpen), late = open.filter(isLate).length;
  return (
    <div className="world"><div className="who-head"><BrandFace brand={brands[0] || { ...c, name: c.company_name }} size={76}/><div><h1>{c.company_name}</h1><p>{open.length ? `${open.length} open${late ? `, ${late} late` : ''}` : 'Nothing open right now'} <PrivateTag on={c.is_private}/></p></div></div>
      <Folds start="projects">
        <Fold id="brands" label={brands.length === 1 ? 'Brand' : 'Brands'} count={brands.length} hint="Posts, Trello and numbers"><Few empty="No brand yet.">{brands.map(b => <Line key={b.id} to={`${base}/brands/${b.id}`} face={<BrandFace brand={b} size={48}/>} name={b.name} note={b.ig ? `@${b.ig}` : b.industry || 'Open the brand page'}/>)}</Few></Fold>
        <Fold id="projects" label="Projects" count={projects.length} hint="Tap one to see every video in it"><ProjectLines list={projects} base={base} brand={false}/></Fold>
        <Fold id="posting" label="Posting" hint="The next posts"><NextPosts brands={brands}/></Fold>
        {brands[0] && <Fold id="posted" label="Posted" hint="Everything that has gone out" all={['All posts by month', `${base}/posted?brand=${brands[0].id}`]}><Posted brand={brands[0].id}/></Fold>}
        <Fold id="tasks" label="Tasks" count={open.length} hint="One stage at a time"><TaskStages list={tasks} base={base} brand={false}/></Fold>
        <Fold id="files" label="Files" count={files.length} hint="Finished videos and designs"><FileLines list={files} base={base}/></Fold>
        <Fold id="team" label="Team" hint="Who may open this client"><ClientTeam c={c} people={w.people.filter(p => p.role === 'professional')}/></Fold>
        <Fold id="more" label="More" hint="Map and contact details"><Tools pages={w.user && worlds('admin')[0].pages.filter(p => /brand-map|clients/.test(p.to)).map(p => ({ ...p, to: /map/.test(p.to) ? `${p.to}?brand=${id}` : p.to }))}/></Fold>
      </Folds></div>
  );
};
export { Wait };
