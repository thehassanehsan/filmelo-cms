import { useNavigate } from 'react-router-dom';
import { api } from '../utils/api';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { homePath } from '../lib/worlds';
import { addDays, prettyDay, tasksChanged, today } from '../lib/tasks';
import { Camera, ExternalLink, Plus } from '../lib/icons';
import { Spinner, toast } from './ui';

// The shooting day of one video, from inside its task
export const TaskShoot = ({ t, admin, onClose }) => {
  const go = useNavigate(), { setPanel } = useWorkspace(), client = t.client_id || t.shoot?.client_id, got = useGet(admin && client ? [`/shoots?from=${addDays(today(), -14)}&to=${addDays(today(), 90)}&client=${client}`] : ['/brands']), list = (client ? got?.[0] || [] : []).filter(s => s.id !== t.shoot?.id);
  const put = async (fn, say) => { try { await fn(); tasksChanged(); toast.success(say); } catch (e) { toast.error(e.message); } }, base = homePath(admin ? 'admin' : 'professional');
  return <div className="went-out">{t.shoot && <div className="picks wrap"><button type="button" className="pick" onClick={() => { onClose(); go(`${base}/shoots?shoot=${t.shoot.id}`); }}><Camera size={18}/> Open the shoot</button>{t.shoot.footage_link && <a className="pick" href={t.shoot.footage_link} target="_blank" rel="noopener noreferrer">Raw footage <ExternalLink size={16}/></a>}{admin && t.project_id && <button type="button" className="pick" onClick={() => put(() => api.delete(`/shoots/${t.shoot.id}/videos/${t.id}`), 'Taken off the shoot')}>Take it off</button>}</div>}
    {admin && t.project_id && (!got ? <Spinner/> : <>{list.length > 0 && <p>{t.shoot ? 'Or move it to' : 'Put it on a shoot'}</p>}<div className="picks wrap">{list.map(s => <button type="button" key={s.id} className="pick" onClick={() => put(() => api.post(`/shoots/${s.id}/videos`, { ids: [t.id] }), `On the shoot of ${prettyDay(s.day)}`)}>{prettyDay(s.day)}<small>{s.title}</small></button>)}{!t.shoot && <button type="button" className="pick" onClick={() => { onClose(); setPanel({ create: { kind: 'shoot', client_id: client } }); }}><Plus size={17} strokeWidth={3}/> New shoot</button>}</div></>)}</div>;
};
