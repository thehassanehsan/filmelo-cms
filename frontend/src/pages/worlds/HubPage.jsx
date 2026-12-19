import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { whileAway } from '../../lib/payday';
import { useFeed } from '../../lib/look';
import { FeedHome } from '../feed/FeedHome';
import { useGet } from '../../lib/useGet';
import { artUrl } from '../../lib/art';
import { useTasks } from '../../lib/useTasks';
import { many } from '../../lib/worldData';
import { AlertInvite } from '../../components/AlertSwitch';
import { Buddy, nightTime } from '../../components/Buddy';
import { BrandProgress } from '../../components/HomeBits';
import { LiveStrip } from '../../components/LiveStrip';
import { NeedsYou, needs } from '../../components/NeedsYou';
import { isLate, isOpen } from '../../components/TaskLine';
import { greeting } from '../../components/ui';

// Home answers two questions: what needs me, and where do I go
export const HubPage = () => useFeed() ? <FeedHome/> : <ClassicHome/>;
const ClassicHome = () => {
  const { user } = useAuth(), { setTaskId, setPanel } = useWorkspace(), admin = user.role === 'admin', base = admin ? '/admin' : '/professional';
  const { tasks, loading, setStatus } = useTasks(), month = useGet(['/posting/coming', '/brands/progress', '/brands']);
  const [cheer, setCheer] = useState(false);
  useEffect(() => { let id; const f = () => { setCheer(true); clearTimeout(id); id = setTimeout(() => setCheer(false), 2400); }; addEventListener('fm:cheer', f); return () => { removeEventListener('fm:cheer', f); clearTimeout(id); }; }, []);
  useEffect(() => { if (!loading) whileAway(tasks, user); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !loading && month, groups = ready ? needs({ tasks, coming: month[0], brands: month[2], user }) : [], total = new Set(groups.flatMap(g => g.list.map(x => x.key))).size;
  const late = tasks.some(t => isOpen(t) && isLate(t) && (admin || t.assigned_to === user.id)), mood = cheer ? 'cheer' : late ? 'worry' : nightTime() ? 'sleep' : 'happy';
  const line = !ready ? 'One second' : cheer ? 'Nice one!' : total ? `${many(total, 'thing needs', 'things need')} you.` : 'Nothing needs you. Enjoy it.';
  const doors = admin ? [['Posted', 'Videos that went out', 'play', '#37C5FF', 'pier', 'posted'], ['Tasks', 'Who is on what', 'plane', '#2BD17E', 'dunes', 'tasks'], ['Brands', 'Everything about one brand', 'burger', '#B79CFF', 'night', 'work'], ['New task', 'Give someone work', 'coins', '#D8F000', 'dunes', null]]
    : [['My tasks', 'Everything you are on', 'plane', '#2BD17E', 'dunes', 'tasks'], ['Posted', 'Videos that went out', 'play', '#37C5FF', 'pier', 'posted'], ['Brands', 'The ones you work on', 'burger', '#B79CFF', 'night', 'work'], ['Team', 'Chat, reports and your pay', 'coins', '#D8F000', 'dunes', 'crew']];
  return (
    <div className="hub calm">
      <header className="hub-hi"><Buddy mood={mood} size={96}/><div><h1>{greeting(user.name)}</h1><p className="hub-say" key={line}>{line}</p></div></header>
      <AlertInvite/>
      {ready && <NeedsYou groups={groups} setStatus={setStatus} admin={admin}/>}
      <nav className="doors four" aria-label="Where to">{doors.map(([label, words, art, color, scene, to], i) => {
        const p = { 'data-quiet': true, className: 'door', style: { '--i': i, '--w': color, '--pic': `url(/scenes/${scene}-m.webp)` } };
        const inside = <><span className="door-pic" aria-hidden="true"/><img className="door-art" src={artUrl(art)} alt="" draggable="false"/><span className="door-text"><b>{label}</b><small>{words}</small></span></>;
        return to ? <Link key={label} {...p} to={`${base}/${to}`}>{inside}</Link> : <button key={label} {...p} onClick={() => setPanel('create')}>{inside}</button>; })}</nav>
      {ready && <BrandProgress month={month[1]} brands={month[2]} base={base}/>}
      {ready && <LiveStrip tasks={tasks} month={month[1]} brands={month[2]} coming={month[0]} base={base} open={setTaskId}/>}
    </div>
  );
};
