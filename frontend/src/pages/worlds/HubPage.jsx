import { Link } from 'react-router-dom';
import { ArrowRight } from '../../lib/icons';
import { useAuth } from '../../context/AuthContext';
import { useGet } from '../../lib/useGet';
import { worlds } from '../../lib/worlds';
import { today, workDay } from '../../lib/tasks';
import { isLate, isOpen } from '../../components/TaskLine';
import { greeting } from '../../components/ui';
import { many } from '../../lib/worldData';

const COVER = { work: 'dunes', team: 'night', admin: 'pier' };

// Home is two or three big doors, and one line about today
export const HubPage = () => {
  const { user } = useAuth(), got = useGet(['/tasks']), tasks = got?.[0] || [], open = tasks.filter(isOpen);
  const mine = open.filter(t => t.assigned_to === user.id), list = user.role === 'admin' && !mine.length ? open : mine;
  const due = list.filter(t => workDay(t) && workDay(t) <= today()).length, late = open.filter(isLate).length, nobody = open.filter(t => !t.assigned_to).length;
  const say = { work: open.length ? `${many(open.length, 'open task')}` : 'Nothing open', team: user.role !== 'admin' ? 'Chat, reports and your pay' : nobody ? `${many(nobody, 'task needs', 'tasks need')} a person` : 'Everyone has their work', admin: late ? `${late} running late` : 'Everything on time' };
  const doors = worlds(user.role, user.is_super);
  return (
    <div className="hub">
      <header className="hub-hi"><h1>{greeting(user.name)}</h1>
        <Link to={`${doors[0].to.replace(/work$/, 'today')}`} className="hub-today">{!got ? 'Looking at today' : due ? `${many(due, 'thing')} for today` : 'Nothing due today'} <ArrowRight size={18}/></Link></header>
      <nav className="doors" aria-label="Where to">{doors.map((d, i) => (
        <Link key={d.key} to={d.to} data-w={d.key} className="door" style={{ '--i': i, '--pic': `url(/scenes/${COVER[d.key]}-m.webp)` }}>
          <span className="door-pic" aria-hidden="true"/><span className="door-text"><b>{d.label}</b><small>{got ? say[d.key] : ' '}</small></span></Link>))}</nav>
    </div>
  );
};
