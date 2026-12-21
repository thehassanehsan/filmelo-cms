import { Trail } from '../admin/TrailPage';
import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Fold, Folds, Few, Line, Meter } from '../../components/Fold';
import { TaskLine, byDue, isLate, isOpen } from '../../components/TaskLine';
import { BrandFace } from '../../components/BrandFace';
import { HideButton } from '../../components/HideButton';
import { EditField } from '../../components/EditField';
import { Avatar, PrivateTag, fmtCurrency, toast } from '../../components/ui';
import { dueDay, prettyDay, tasksChanged } from '../../lib/tasks';
import { brandOf, useWorld } from '../../lib/worldData';
import { useWorkspace } from '../../context/WorkspaceContext';
import { api } from '../../utils/api';
import { Wait } from '../../components/WorkBits';

// Everyone in the team. Open someone for their work, the brands they can open and their flat rate.
export const CrewPage = () => {
  const w = useWorld(); if (!w) return <Wait/>; const { people, base } = w;
  return <div className="world"><Few n={30} empty="Nobody has joined yet.">{people.map(p => { const now = p.open.find(t => t.status === 'in_progress'), late = p.open.filter(isLate).length; return <Line key={p.id} to={`${base}/crew/${p.id}`} face={<Avatar initials={p.initials} size="lg"/>} name={<>{p.name} <PrivateTag on={p.is_hidden}/></>} late={late > 0} note={late ? `${late} late` : now ? `On ${now.title}` : p.open.length ? `${p.open.length} waiting` : 'Free right now'} right={p.list.length > 0 && <Meter done={p.done.length} total={p.list.length}/>}/>; })}</Few></div>;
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
  const late = p.open.filter(isLate).length;
  const timed = p.done.filter(t => dueDay(t) && t.completed_at), onTime = timed.filter(t => String(t.completed_at).slice(0, 10) <= dueDay(t)).length;
  const names = [...new Set(p.list.map(t => t.client_name).filter(Boolean))].map(n => ({ n, list: p.list.filter(t => t.client_name === n) })).sort((a, b) => b.list.filter(isOpen).length - a.list.filter(isOpen).length);
  return (
    <div className="world"><div className="who-head"><Avatar initials={p.initials} size="xl"/><div><h1>{p.name}</h1><p>{p.open.length ? `${p.open.length} open${late ? `, ${late} late` : ''}` : 'Free right now'}{timed.length > 2 ? ` · ${Math.round(onTime / timed.length * 100)}% on time` : ''} <PrivateTag on={hidden ?? p.is_hidden}/></p></div>{!me && 'is_hidden' in p && <HideButton kind="user" item={{ id: p.id, is_hidden: hidden ?? p.is_hidden }} name={p.name} onChange={setHidden}/>}</div>
      <Folds start="tasks">
        <Fold id="tasks" label={me ? 'My tasks' : 'Tasks'} count={p.open.length} hint="Soonest first, with how far each one is"><Few n={8} empty="Nothing open.">{[...p.open].sort(byDue).map(t => <TaskLine key={t.id} t={t} base={base} who={false}/>)}</Few></Fold>
        <Fold id="brands" label="Brands" count={names.length} hint={me ? 'Who you make videos for' : `Who ${p.name.split(' ')[0]} makes videos for`}><Few empty="No brands yet.">{names.map(({ n, list }) => { const b = brandOf(w, n), o = list.filter(isOpen).length; return <Line key={n} to={b.id ? `${base}/brands/${b.id}` : undefined} face={<BrandFace brand={b} size={48}/>} name={n} note={o ? `${o} open` : 'All finished'} end={<Meter done={list.length - o} total={list.length}/>}/>; })}</Few>{w.admin && p.role === 'professional' && <Access w={w} p={p}/>}</Fold>
        <Fold id="done" label="Finished" count={p.done.length} hint="Finished videos and tasks"><Few n={8} empty="Nothing finished yet.">{[...p.done].sort((a, b) => String(b.completed_at || '').localeCompare(String(a.completed_at || ''))).map(t => <Line key={t.id} onClick={() => setTaskId(t.id)} name={t.title} note={[t.client_name, t.completed_at && `finished ${prettyDay(String(t.completed_at).slice(0, 10), { day: 'numeric', month: 'short' })}`].filter(Boolean).join(' · ')}/>)}</Few></Fold>
        {w.admin && !me && <Fold id="trail" label="Activity" hint="When they came in, what they looked at and pressed"><Trail who={p.id}/></Fold>}
        {w.admin && 'flat_rate' in p && <Fold id="rate" label="Flat rate" count={Number(p.flat_rate) ? fmtCurrency(p.flat_rate) : null} hint="What one task pays"><Rate p={p}/></Fold>}
      </Folds></div>
  );
};
