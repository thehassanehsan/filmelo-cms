import { useState } from 'react';
import { Fold, Folds, Few, Line, Meter, Tools, useFold } from '../../components/Fold';
import { TaskLine, byDue, isLate, isOpen } from '../../components/TaskLine';
import { BrandFace } from '../../components/BrandFace';
import { Avatar, Roll, fmtCurrency } from '../../components/ui';
import { COLS, addDays, dueDay, dueLabel, today } from '../../lib/tasks';
import { many, useWorld } from '../../lib/worldData';
import { useGet } from '../../lib/useGet';
import { worlds } from '../../lib/worlds';
import { ProjectLines, Wait } from './WorkPage';

// Everyone's work by stage, in one bar
const Split = ({ list }) => <span className="split" role="img" aria-label={COLS.map(c => `${list.filter(t => t.status === c.key).length} ${c.label}`).join(', ')}>{[...COLS].reverse().map(c => { const n = list.filter(t => t.status === c.key).length; return n ? <i key={c.key} className={`s-${c.key}`} style={{ flexGrow: n }}>{n}</i> : null; })}</span>;

const Money = () => { const d = useGet(['/dashboard/stats']); if (!d) return null; const s = d[0]; return <div className="sums">{[['Paid so far', fmtCurrency(s.revenue)], ['Unpaid invoices', s.pending_invoices], ['Active projects', s.active_projects]].map(([l, v]) => <div key={l}><b><Roll value={v}/></b><span>{l}</span></div>)}</div>; };

const Glance = ({ items }) => { const { set } = useFold(); return <div className="glance">{items.map(([n, label, to, hot]) => <button key={label} className={hot && n ? 'hot' : ''} onClick={() => set(to)}><b><Roll value={n}/></b><span>{label}</span></button>)}</div>; };

export const ControlPage = () => {
  const w = useWorld(), [when, setWhen] = useState(null);
  if (!w) return <Wait/>;
  const { base, tasks, clients, projects, people, brands } = w, open = tasks.filter(isOpen), now = today(), week = addDays(now, 7);
  const late = open.filter(isLate), soon = open.filter(t => dueDay(t) && dueDay(t) >= now && dueDay(t) <= week), review = open.filter(t => t.status === 'review'), later = open.filter(t => dueDay(t) > week), undated = open.filter(t => !dueDay(t));
  const groups = [['Late', late], ['Next 7 days', soon], ['Later', later], ['No date', undated]], at = when ?? (late.length ? 'Late' : 'Next 7 days'), list = [...groups.find(g => g[0] === at)[1]].sort(byDue);
  const live = projects.filter(p => p.status !== 'completed' && p.status !== 'done').sort((a, b) => (dueDay(a) || '9').localeCompare(dueDay(b) || '9'));
  return (
    <div className="world"><h1>Admin</h1>
      <Folds start="due">
        <Glance items={[[late.length, 'late', 'due', true], [soon.length, 'due in 7 days', 'due'], [review.length, 'waiting for review', 'review'], [open.filter(t => !t.assigned_to).length, 'without a person', 'people']]}/>
        <Fold id="due" label="Due dates" hint="What lands when"><div className="stages" role="group" aria-label="When">{groups.map(([g, l]) => <button key={g} aria-pressed={at === g} onClick={() => setWhen(g)}>{g}<b>{l.length}</b></button>)}</div>
          <Few key={at} n={6} empty={at === 'Late' ? 'Nothing is late.' : 'Nothing here.'}>{list.map(t => <TaskLine key={t.id} t={t} base={base}/>)}</Few></Fold>
        <Fold id="review" label="For review" count={review.length} hint="Videos waiting for your yes"><Few n={6} empty="Nothing is waiting for review.">{review.map(t => <TaskLine key={t.id} t={t} base={base} stage={false}/>)}</Few></Fold>
        <Fold id="clients" label="Clients" count={clients.length} hint="How far each one’s work is"><Few n={8} empty="No clients yet.">{clients.map(c => { const l = tasks.filter(t => t.client_name === c.company_name), o = l.filter(isOpen), next = o.map(dueDay).filter(Boolean).sort()[0], b = brands.find(x => x.client_id === c.id) || { ...c, name: c.company_name }; return <Line key={c.id} to={`${base}/work/${c.id}`} face={<BrandFace brand={b} size={48}/>} name={c.company_name} late={next && next < now} note={o.length ? next ? `${o.length} open · next due ${dueLabel(next).replace(/^T/, 't')}` : `${o.length} open` : 'All done'} end={<Meter done={l.length - o.length} total={l.length}/>}/>; })}</Few></Fold>
        <Fold id="projects" label="Projects" count={live.length} hint="Soonest due first"><ProjectLines list={live} base={base}/></Fold>
        <Fold id="people" label="Team progress" count={people.length} hint="Who has what, and how far">
          <p className="legend">{[...COLS].reverse().map(c => <span key={c.key}><i className={`s-${c.key}`}/>{c.label}</span>)}</p>
          <Few n={10} empty="Nobody has joined yet.">{people.map(p => <Line key={p.id} to={`${base}/crew/${p.id}`} face={<Avatar initials={p.initials} size="md"/>} name={p.name} note={p.open.filter(isLate).length ? `${p.open.filter(isLate).length} late` : many(p.open.length, 'open task')} late={p.open.some(isLate)} end={p.list.length ? <Split list={p.list}/> : null}/>)}
            {open.some(t => !t.assigned_to) && <Line key="none" to={`${base}/crew?open=nobody`} face={<Avatar initials="?" size="md"/>} name="Nobody yet" note={`${open.filter(t => !t.assigned_to).length} tasks to hand out`}/>}</Few></Fold>
        <Fold id="money" label="Money" hint="Paid, unpaid and pay" all={['The full picture', `${base}/overview`]}><Money/></Fold>
        <Fold id="more" label="More" hint="Invoices, reports, settings"><Tools pages={worlds('admin', w.user.is_super)[2].pages.filter(p => !p.to.endsWith('overview'))}/></Fold>
      </Folds></div>
  );
};
