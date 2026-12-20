import { BellRing, CheckSquare, DollarSign, HeartFull, MessageSquare, X } from '../../lib/icons';

const KIND = (n) => /message|chat/i.test(n.type + n.title) ? ['#7443F0', MessageSquare] : /pay|invoice|money/i.test(n.type + n.title) ? ['#0B7A4B', DollarSign] : /done|approv|complete/i.test(n.title) ? ['#E0244F', HeartFull] : /post|remind|due/i.test(n.type + n.title) ? ['#C2410C', BellRing] : ['#1D4ED8', CheckSquare];
const short = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 3600 ? `${Math.max(1, Math.floor(s / 60))}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 86400)}d`; };
// Notifications as one calm list: today, this week, earlier
export const Activity = ({ notifs, open, clear, readAll, clearAll, onClose }) => {
  const age = (n) => (Date.now() - new Date(n.created_at)) / 864e5, groups = [['Today', n => age(n) < 1], ['This week', n => age(n) >= 1 && age(n) < 7], ['Earlier', n => age(n) >= 7]];
  return <><header><h2>Notifications</h2><button className="ig-icon" onClick={onClose} aria-label="Close notifications"><X size={26}/></button></header>
    {notifs.length > 0 && <div className="act-tools"><button className="ig-btn" onClick={readAll}>Mark all read</button><button className="ig-btn" onClick={clearAll}>Clear all</button></div>}
    {groups.map(([l, f]) => { const list = notifs.filter(f); return list.length > 0 && <section key={l}><h3>{l}</h3>{list.map(n => { const [c, I] = KIND(n); return <div key={n.id} className={`act ${n.is_read ? '' : 'new'}`}><button onClick={() => open(n)}><i style={{ background: c }}><I size={22}/></i><span><b>{n.title}</b> {n.message} <small>{short(n.created_at)}</small></span></button><button className="ig-icon" onClick={e => clear(e, n.id)} aria-label={`Clear ${n.title}`}><X size={17}/></button></div>; })}</section>; })}
    {!notifs.length && <div className="act-none"><span><HeartFull size={40}/></span><h3>You’re all caught up</h3><p>When someone gives you work, writes to you or finishes something, it shows here.</p></div>}</>;
};
