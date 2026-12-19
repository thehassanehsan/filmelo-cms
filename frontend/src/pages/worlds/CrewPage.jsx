import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Fold, Folds, Few, Line, Meter, Stage, Tools } from '../../components/Fold';
import { TaskLine, byDue, dueWords, isLate, isOpen } from '../../components/TaskLine';
import { BrandFace } from '../../components/BrandFace';
import { MindMap } from '../../components/MindMap';
import { personTree, teamTree } from '../../lib/mind';
import { HideButton } from '../../components/HideButton';
import { EditField, SaveBar } from '../../components/EditField';
import { Avatar, PrivateTag, fmtCurrency, toast } from '../../components/ui';
import { dueDay, prettyDay, tasksChanged } from '../../lib/tasks';
import { brandOf, useWorld } from '../../lib/worldData';
import { worlds } from '../../lib/worlds';
import { useWorkspace } from '../../context/WorkspaceContext';
import { api } from '../../utils/api';
import { Wait } from './WorkPage';

const Give = ({ t, people, onGive }) => {
  const [to, setTo] = useState(''), name = people.find(p => p.id === to)?.name.split(' ')[0];
  return <div className={`line give ${to ? 'is-dirty' : ''}`}><span className="line-text"><b>{t.title}</b><small className={isLate(t) ? 'late' : ''}>{[t.client_name, dueWords(t)].filter(Boolean).join(' · ')}</small></span>
    <select className="form-select" value={to} aria-label={`Who takes ${t.title}`} onChange={e => setTo(e.target.value)}><option value="" disabled>Give to</option>{people.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select>
    {to && <SaveBar label={`Give to ${name}`} onSave={() => onGive(t, to)} onCancel={() => setTo('')}/>}</div>;
};

export const CrewPage = () => {
  const w = useWorld(), [gone, setGone] = useState([]);
  if (!w) return <Wait/>;
  if (!w.admin) return <Person w={w} id={w.user.id}/>;
  const { people, base } = w, nobody = w.tasks.filter(t => isOpen(t) && !t.assigned_to && !gone.includes(t.id)).sort(byDue);
  const give = async (t, id) => { setGone(g => [...g, t.id]); try { await api.put(`/tasks/${t.id}`, { assigned_to: id }); tasksChanged(); toast.success(`${people.find(p => p.id === id).name.split(' ')[0]} has it now`); } catch (e) { setGone(g => g.filter(x => x !== t.id)); toast.error(e.message); } };
  return (
    <div className="world"><h1>Team</h1>
      <Folds start="people">
        <Fold id="people" label="People" count={people.length} hint="Tap someone to see their work">
          <Few n={10} empty="Nobody has joined yet.">{people.map(p => { const now = p.open.find(t => t.status === 'in_progress'), late = p.open.filter(isLate).length; return <Line key={p.id} to={`${base}/crew/${p.id}`} face={<Avatar initials={p.initials} size="lg"/>} name={<>{p.name} <PrivateTag on={p.is_hidden}/></>} late={late > 0} note={late ? `${late} late` : now ? `On ${now.title}` : p.open.length ? `${p.open.length} waiting` : 'Free right now'} end={<Meter done={p.done.length} total={p.list.length}/>}/>; })}</Few></Fold>
        <Fold id="nobody" label="Needs a person" count={nobody.length} hot={nobody.length > 0} hint="Work nobody has been given"><Few n={6} empty="Every task has someone.">{nobody.map(t => <Give key={t.id} t={t} people={people} onGive={give}/>)}</Few></Fold>
        <Fold id="map" label="Map" hint="People, their brands and videos" all={['Open the map', `${base}/team-map`]}><MindMap inline root={teamTree(w)} label="Mind map of the team"/></Fold>
        <Fold id="more" label="More" hint="Chat, daily reports, pay, logins"><Tools pages={worlds('admin')[1].pages.filter(p => !p.to.endsWith('team-map'))}/></Fold>
      </Folds></div>
  );
};

export const PersonPage = () => { const w = useWorld(), { id } = useParams(); return w ? <Person w={w} id={id}/> : <Wait/>; };

// Which businesses someone may open, besides the ones their tasks already bring
const Access = ({ w, p }) => {
  const [on, setOn] = useState(() => new Set(w.clients.filter(c => c.people?.includes(p.id)).map(c => c.id))), has = new Set(p.open.map(t => t.client_name));
  const flip = async (c) => { const add = !on.has(c.id), next = new Set(on); add ? next.add(c.id) : next.delete(c.id); setOn(next); try { await api.put(`/clients/${c.id}/people`, { user_id: p.id, on: add }); } catch (e) { setOn(on); toast.error(e.message); } };
  return <div className="access"><h3>Businesses {p.name.split(' ')[0]} can open</h3><p>A business also opens by itself while they have a task for it.</p><div className="picks wrap">{w.clients.map(c => <button key={c.id} className="pick" aria-pressed={on.has(c.id) || has.has(c.company_name)} disabled={has.has(c.company_name) && !on.has(c.id)} onClick={() => flip(c)}>{c.company_name}</button>)}</div></div>;
};

// What someone gets for each task they are given. It can always be changed on the task itself.
const Rate = ({ p }) => {
  const [rate, setRate] = useState(Number(p.flat_rate) || ''), [fill, setFill] = useState(true), name = p.name.split(' ')[0], unpaid = p.open.filter(t => !Number(t.monetary_value)).length;
  const save = async (v) => { const r = await api.put(`/users/${p.id}/rate`, { rate: v, fill: fill && unpaid > 0 }); setRate(Number(r.flat_rate) || ''); tasksChanged(); toast.success(r.flat_rate ? `${name} gets ${fmtCurrency(r.flat_rate)} a task${r.filled ? `, ${r.filled} open ${r.filled === 1 ? 'task' : 'tasks'} filled in` : ''}` : `${name} has no flat rate now`); };
  return <div className="rate-box"><p>{rate ? <>Every new task given to {name} starts at <b>{fmtCurrency(rate)}</b>. You can still change it on any task.</> : `Optional. Set an amount and every task you give ${name} starts with it.`}</p>
    <EditField label="Flat rate for one task" type="number" min="0" inputMode="decimal" placeholder="No flat rate" value={rate} onSave={save}/>
    {unpaid > 0 && <label className="rate-fill"><input type="checkbox" checked={fill} onChange={e => setFill(e.target.checked)}/> When I save, also put it on {unpaid === 1 ? 'the open task' : `the ${unpaid} open tasks`} with no pay yet</label>}</div>;
};

const Person = ({ w, id }) => {
  const [hidden, setHidden] = useState(null), { setTaskId } = useWorkspace();
  const p = w.people.find(x => x.id === id), { base } = w, me = id === w.user.id;
  if (!p) return <div className="world"><p className="quiet">This person is no longer here.</p><Link className="btn btn-secondary" to={`${base}/crew`}>Back to Team</Link></div>;
  const moving = p.open.filter(t => t.status !== 'todo'), late = p.open.filter(isLate).length;
  const timed = p.done.filter(t => dueDay(t) && t.completed_at), onTime = timed.filter(t => String(t.completed_at).slice(0, 10) <= dueDay(t)).length;
  const names = [...new Set(p.list.map(t => t.client_name).filter(Boolean))].map(n => ({ n, list: p.list.filter(t => t.client_name === n) })).sort((a, b) => b.list.filter(isOpen).length - a.list.filter(isOpen).length);
  return (
    <div className="world"><div className="who-head"><Avatar initials={p.initials} size="xl"/><div><h1>{p.name}</h1><p>{p.open.length ? `${p.open.length} open${late ? `, ${late} late` : ''}` : 'Free right now'}{timed.length > 2 ? ` · ${Math.round(onTime / timed.length * 100)}% on time` : ''} <PrivateTag on={hidden ?? p.is_hidden}/></p></div>{!me && 'is_hidden' in p && <HideButton kind="user" item={{ id: p.id, is_hidden: hidden ?? p.is_hidden }} name={p.name} onChange={setHidden}/>}</div>
      <Folds start="tasks">
        <Fold id="tasks" label={me ? 'My tasks' : 'Tasks'} count={p.open.length} hint="Soonest first"><Few n={6} empty="Nothing open.">{[...p.open].sort(byDue).map(t => <TaskLine key={t.id} t={t} base={base} who={false} stage={false}/>)}</Few></Fold>
        <Fold id="brands" label="Brands" count={names.length} hint={me ? 'Who you make videos for' : `Who ${p.name.split(' ')[0]} makes videos for`}><Few empty="No brands yet.">{names.map(({ n, list }) => { const b = brandOf(w, n), o = list.filter(isOpen).length; return <Line key={n} to={b.id ? `${base}/brands/${b.id}` : undefined} face={<BrandFace brand={b} size={48}/>} name={n} note={o ? `${o} open` : 'All finished'} end={<Meter done={list.length - o} total={list.length}/>}/>; })}</Few>{w.admin && p.role === 'professional' && <Access w={w} p={p}/>}</Fold>
        <Fold id="progress" label="In progress" count={moving.length} hint="How far each video is"><Few empty="Nothing is being worked on.">{moving.map(t => <div key={t.id} className="video-line"><TaskLine t={t} base={base} who={false} stage={false}/><Stage status={t.status}/></div>)}</Few></Fold>
        <Fold id="done" label="Completed" count={p.done.length} hint="Finished videos and tasks"><Few n={8} empty="Nothing finished yet.">{[...p.done].sort((a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || ''))).map(t => <Line key={t.id} onClick={() => setTaskId(t.id)} name={t.title} note={[t.client_name, t.completed_at && `finished ${prettyDay(String(t.completed_at).slice(0, 10), { day: 'numeric', month: 'short' })}`].filter(Boolean).join(' · ')}/>)}</Few></Fold>
        {w.admin && 'flat_rate' in p && <Fold id="rate" label="Flat rate" count={Number(p.flat_rate) ? fmtCurrency(p.flat_rate) : null} hint="What one task pays"><Rate p={p}/></Fold>}
        <Fold id="map" label="Map" hint={`${me ? 'Your' : 'Their'} brands and videos, branch by branch`} all={w.admin ? ['Open the map', `${base}/team-map?who=${p.id}`] : null}>{names.length ? <MindMap inline root={personTree(w, p)} start={{ [`${p.id}/b:${names[0].n}`]: true }} label={`Mind map of ${p.name}’s work`}/> : <p className="quiet">No brand work yet.</p>}</Fold>
        {!w.admin && <Fold id="more" label="More" hint="Chat, my day, pay, settings"><Tools pages={worlds('professional')[1].pages}/></Fold>}
      </Folds></div>
  );
};
