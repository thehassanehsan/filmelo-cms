import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { whileAway } from '../../lib/payday';
import { useFeed } from '../../lib/look';
import { FeedHome } from '../feed/FeedHome';
import { useGet } from '../../lib/useGet';
import { ShootSoon } from '../../components/ShootSheet';
import { addDays, today } from '../../lib/tasks';
import { useTasks } from '../../lib/useTasks';
import { AlertInvite, CharacterInvite } from '../../components/AlertSwitch';
import { Buddy, nightTime } from '../../components/Buddy';
import { BrandProgress } from '../../components/HomeBits';
import { Wall } from '../../components/Wall';
import { NeedsYou, needs } from '../../components/NeedsYou';
import { isLate, isOpen } from '../../components/TaskLine';
import { greeting } from '../../components/ui';

// Home answers one question: what needs me now
export const HubPage = () => useFeed() ? <FeedHome/> : <ClassicHome/>;
const ClassicHome = () => {
  const { user } = useAuth(), admin = user.role === 'admin', base = admin ? '/admin' : '/professional';
  const { tasks, loading, setStatus } = useTasks(), month = useGet(['/posting/coming', '/brands/progress', '/brands']), shoots = useGet([`/shoots?from=${today()}&to=${addDays(today(), 1)}`])?.[0];
  const [cheer, setCheer] = useState(false);
  useEffect(() => { let id; const f = () => { setCheer(true); clearTimeout(id); id = setTimeout(() => setCheer(false), 2400); }; addEventListener('fm:cheer', f); return () => { removeEventListener('fm:cheer', f); clearTimeout(id); }; }, []);
  useEffect(() => { if (!loading) whileAway(tasks, user); }, [loading]); // eslint-disable-line react-hooks/exhaustive-deps

  const ready = !loading && month, groups = ready ? needs({ tasks, coming: month[0], brands: month[2], user }) : [], total = new Set(groups.flatMap(g => g.list.map(x => x.key))).size;
  const late = tasks.some(t => isOpen(t) && isLate(t) && (admin || t.assigned_to === user.id)), mood = cheer ? 'cheer' : late ? 'worry' : nightTime() ? 'sleep' : 'happy';
  const line = !ready ? 'One second' : cheer ? 'Nice one!' : total ? 'Here’s what to do first.' : 'Nothing needs you. Enjoy it.';
  return (
    <div className="hub calm">
      <Wall brands={month?.[2] || []} month={month?.[1] || []}><div className="hub-hi"><Buddy mood={mood} size={96}/><div><h1>{greeting(user.name)}</h1><p className="hub-say" key={line}>{line}</p></div></div></Wall>
      <CharacterInvite user={user}/>
      <AlertInvite/>
      <ShootSoon list={shoots} base={base} now={today()}/>
      {ready && <NeedsYou groups={groups} setStatus={setStatus} admin={admin}/>}
      {ready && <BrandProgress month={month[1]} brands={month[2]} base={base}/>}
    </div>
  );
};
