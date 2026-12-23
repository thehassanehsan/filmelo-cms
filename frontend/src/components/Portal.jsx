import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../utils/api';
import { COLS, stageOf, tasksChanged } from '../lib/tasks';
import { Check, Eye, EyeOff, User } from '../lib/icons';
import { Confirm, Spinner, plural, toast } from './ui';

// What a client sees of a project. Choose the login first, then the project, then each video.
const usePortal = (id) => {
  const [d, setD] = useState(null), load = useCallback(() => api.get(`/portal/${id}`).then(setD).catch(e => toast.error(e.message)), [id]);
  useEffect(() => { setD(null); load(); }, [load]);
  const put = async (body) => { try { const r = await api.put(`/portal/${id}`, body); setD(r); tasksChanged(); return r; } catch (e) { toast.error(e.message); load(); return null; } };
  return { d, put };
};
const NoLogins = () => <p className="quiet">No client has a login yet. <Link to="/admin/team">Make one in Team, Logins</Link>, then choose it here.</p>;
// Showing one brand's work to another brand's login is almost always a slip, so it asks
const useSure = (d) => { const [ask, setAsk] = useState(null); return { sure: (l, go) => l.own || !d.logins.some(x => x.own) && d.project.brand && (l.brands || '').toLowerCase().includes(d.project.brand.toLowerCase()) ? go() : setAsk({ l, go }), box: <Confirm open={!!ask} onClose={() => setAsk(null)} title={`Show this to ${ask?.l.name}?`} message={`This is work for ${d?.project.brand || 'no brand'}. ${ask?.l.name}’s login ${ask?.l.brands ? `belongs to ${ask.l.brands}` : 'isn’t joined to a brand'}.`} onConfirm={() => ask.go()}/> }; };
const Logins = ({ list, on, onPick, label }) => <div className="picks wrap" role="group" aria-label={label}>{list.map(l => <button type="button" key={l.id} className="pick" aria-pressed={on(l)} onClick={() => onPick(l)}>{on(l) ? <Check size={18} strokeWidth={3}/> : <User size={18}/>} {l.name}{l.brands && l.brands !== l.name && <small>{l.brands}</small>}</button>)}</div>;

export const ProjectPortal = ({ id }) => {
  const { d, put } = usePortal(id), [who, setWho] = useState(null), { sure, box } = useSure(d);
  if (!d) return <div className="center-pad"><Spinner/></div>;
  if (!d.logins.length) return <NoLogins/>;
  const l = d.logins.find(x => x.id === who) || d.logins.find(x => d.viewers.includes(x.id)) || d.logins.find(x => x.own) || null, on = l && d.viewers.includes(l.id), sees = (t) => on && t.viewers.includes(l.id), done = d.videos.filter(t => t.status === 'done'), hidden = done.filter(t => !sees(t));
  const one = (t) => sees(t) ? put({ user_id: l.id, tasks: [t.id], on: false }) : on ? put({ user_id: l.id, tasks: [t.id], on: true }) : sure(l, () => put({ user_id: l.id, tasks: [t.id], on: true }));
  return <div className="portal"><h5>Which client?</h5><Logins label="Which client" list={d.logins} on={x => x.id === l?.id} onPick={x => setWho(x.id)}/>
    {l && <><div className="portal-main"><span><b>{on ? `${l.name} can see this project` : `${l.name} can’t see this project`}</b><small>{on ? `${plural(d.videos.filter(sees).length, 'video')} chosen, out of ${d.videos.length}` : 'Turn it on, then choose the videos.'}</small></span><button type="button" className="flip" role="switch" aria-checked={!!on} aria-label={`Show this project to ${l.name}`} onClick={() => on ? put({ user_id: l.id, project: false }) : sure(l, () => put({ user_id: l.id, project: true }))}><i/></button></div>
      {on && <>{hidden.length > 0 && <button type="button" className="btn btn-secondary btn-sm" onClick={() => put({ user_id: l.id, tasks: hidden.map(t => t.id), on: true })}>Show every completed one ({hidden.length})</button>}
        <ul className="portal-list">{d.videos.map(t => <li key={t.id}><button type="button" aria-pressed={sees(t)} onClick={() => one(t)}><i>{sees(t) ? <Eye size={19}/> : <EyeOff size={19}/>}</i><span><b>{t.title}</b><small>{COLS.find(c => c.key === stageOf(t)).label}{t.status === 'done' && !t.has_video ? ', no Drive link yet' : ''}</small></span><em>{sees(t) ? 'Shown' : 'Hidden'}</em></button></li>)}</ul>
        <p className="quiet">A video plays for them once it’s completed and has its Drive link. Until then they see its name and “Being made”.</p></>}</>}
    {box}</div>;
};

// The same choice for a single video, inside its task
export const TaskPortal = ({ t, onChange }) => {
  const { d, put } = usePortal(t.project_id), { sure, box } = useSure(d);
  if (!d) return <div className="center-pad"><Spinner/></div>;
  if (!d.logins.length) return <NoLogins/>;
  const me = d.videos.find(x => x.id === t.id), on = (l) => !!me && d.viewers.includes(l.id) && me.viewers.includes(l.id);
  const go = async (l) => { const was = on(l); if (await put({ user_id: l.id, tasks: [t.id], on: !was })) { toast.success(was ? `Hidden from ${l.name}` : `${l.name} sees it in their portal`); onChange?.(); } };
  return <div className="portal"><Logins label="Clients who see this" list={d.logins} on={on} onPick={l => on(l) ? go(l) : sure(l, () => go(l))}/><p className="quiet">{t.status === 'done' && t.drive_link ? 'They can watch it right away.' : 'They see its name now. The video plays for them once it’s completed and has its Drive link.'}</p>{box}</div>;
};
