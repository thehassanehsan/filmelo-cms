import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, Compose, Copy, CornerUpRight, Heart, HeartFull, PaperPlane, Pencil, Search, Trash2, Users2, X } from '../lib/icons';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { play } from '../lib/sound';
import { homePath } from '../lib/worlds';
import { Avatar, Modal, Spinner, toast } from '../components/ui';

const short = (d) => { const s = (Date.now() - new Date(d)) / 1000; return s < 60 ? 'now' : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h` : s < 604800 ? `${Math.floor(s / 86400)}d` : `${Math.floor(s / 604800)}w`; };
const stamp = (d) => { const x = new Date(d), n = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(x).setHours(0, 0, 0, 0)) / 864e5), t = x.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }); return n === 0 ? `Today ${t}` : n === 1 ? `Yesterday ${t}` : `${x.toLocaleDateString('en-GB', n < 7 ? { weekday: 'long' } : { day: 'numeric', month: 'short' })} ${t}`; };
const ROLE = { admin: 'Admin', professional: 'Team', client: 'Client' }, onlyEmoji = (t) => /^(\p{Extended_Pictographic}|\uFE0F|\u200D|\s){1,12}$/u.test(t);
const Face = ({ id, initials, size = 'lg' }) => id === 'team' ? <span className={`dm-team ${size}`}><Users2 size={size === 'lg' ? 28 : 20}/></span> : <Avatar initials={initials || '?'} size={size}/>;

const Thread = ({ who, people, onBack, changed }) => {
  const { user } = useAuth(), team = who.id === 'team', path = team ? '/teamchat' : `/messages/${who.id}`;
  const [list, setList] = useState(null), [text, setText] = useState(''), [menu, setMenu] = useState(null), [edit, setEdit] = useState(null), [pass, setPass] = useState(null), [sure, setSure] = useState(false), end = useRef(), box = useRef(), tap = useRef({});
  const load = useCallback(() => api.get(path).then(l => setList(o => [...l, ...(o || []).filter(m => m.sending)])).catch(e => { setList(l => l || []); toast.error(e.message); }), [path]);
  useEffect(() => { let on = true; api.get(path).then(l => { if (on) { setList(l); changed(); } }).catch(() => on && setList([])); const id = setInterval(() => { if (!document.hidden) load(); }, 4000); return () => { on = false; clearInterval(id); }; }, [path, load, changed]);
  const n = list?.length; useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [n]);
  useEffect(() => { const b = box.current; if (b) { b.style.height = 'auto'; b.style.height = `${Math.min(130, b.scrollHeight)}px`; } }, [text]);
  const put = (m) => setList(l => l.map(x => x.id === m.id ? { ...x, ...m } : x));
  const send = async (say) => {
    const body = (say ?? text).trim(); if (!body) return;
    if (edit && !say) { try { put(await api.put(`/messages/${edit.id}/edit`, { content: body })); setEdit(null); setText(''); } catch (e) { toast.error(e.message); } return; }
    const temp = { id: `t${Date.now()}`, sender_id: user.id, content: body, created_at: new Date().toISOString(), sending: true }; setList(l => [...(l || []), temp]); if (!say) setText(''); play('whoosh');
    try { const m = await api.post(team ? '/teamchat' : '/messages', { content: body, ...(team ? {} : { receiver_id: who.id }) }); setList(l => [...l.filter(x => x.id !== temp.id && x.id !== m.id), m]); changed(); }
    catch (e) { setList(l => l.filter(x => x.id !== temp.id)); if (!say) setText(body); toast.error(e.message); }
  };
  const love = async (m) => { setMenu(null); if (m.sending || m.is_deleted) return; if (!m.loved) play('stage', 2); put({ id: m.id, loved: !m.loved, hearts: (m.hearts || 0) + (m.loved ? -1 : 1) }); try { put(await api.put(`${team ? '/teamchat' : '/messages'}/${m.id}/heart`, {})); } catch (e) { put(m); toast.error(e.message); } };
  const hit = (m) => { const now = Date.now(); if (tap.current.id === m.id && now - tap.current.at < 320) { clearTimeout(tap.current.wait); tap.current = {}; love(m); return; } clearTimeout(tap.current.wait); tap.current = { id: m.id, at: now, wait: setTimeout(() => { setSure(false); setMenu(x => x === m.id ? null : m.id); }, 330) }; };
  const del = async (m) => { if (!sure) { setSure(true); return; } setMenu(null); try { await api.delete(`/messages/${m.id}`); put({ id: m.id, is_deleted: true }); changed(); } catch (e) { toast.error(e.message); } };
  const last = list?.filter(m => m.sender_id === user.id).at(-1), seen = !team && last?.is_read && list.at(-1) === last;
  return <section className="dm-thread" aria-label={`Chat with ${who.name}`}>
    <header><button className="ig-icon dm-back" onClick={onBack} aria-label="Back to all messages"><ChevronLeft size={28}/></button><Face {...who} size="md"/><div><b>{who.name}</b><small>{team ? 'Everyone in the team reads this' : ROLE[who.role] || 'Filmelo'}</small></div></header>
    <div className="dm-list">{!list ? <div className="center-pad"><Spinner/></div> : <>
      <div className="dm-top"><Face {...who}/><b>{who.name}</b><small>{list.length ? '' : 'Say hello. They get a notification.'}</small></div>
      {list.map((m, i) => { const me = m.sender_id === user.id, a = list[i - 1], z = list[i + 1], gap = !a || new Date(m.created_at) - new Date(a.created_at) > 36e5, first = gap || a.sender_id !== m.sender_id, final = !z || z.sender_id !== m.sender_id || new Date(z.created_at) - new Date(m.created_at) > 36e5, big = !m.is_deleted && onlyEmoji(m.content);
        return <Fragment key={m.id}>{gap && <time>{stamp(m.created_at)}</time>}<div className={`dm-row ${me ? 'me' : ''} ${first ? 'first' : ''} ${final ? 'final' : ''} ${m.hearts ? 'hearted' : ''} ${m.sending ? 'sending' : ''}`}>
          {!me && <span className="dm-who">{final && <Avatar initials={m.sender_initials || m.sender_name?.[0] || '?'} size="sm"/>}</span>}
          <div>{team && !me && first && <small className="dm-name">{m.sender_name}</small>}{m.forwarded_from_name && !m.is_deleted && <small className="dm-name">{me ? 'You passed this on' : 'Passed on'} from {m.forwarded_from_name}</small>}
            {m.is_deleted ? <span className="dm-gone">Message deleted</span> : <button className={`dm-say ${big ? 'big' : ''}`} data-quiet onClick={() => hit(m)} aria-expanded={menu === m.id} aria-label={`${me ? 'You' : m.sender_name || who.name}: ${m.content}`}>{m.content}</button>}
            {m.hearts > 0 && !m.is_deleted && <button className="dm-heart" data-quiet onClick={() => love(m)} aria-label={m.loved ? 'Take your heart back' : 'Add a heart'}><HeartFull size={15}/>{m.hearts > 1 && m.hearts}</button>}
            {menu === m.id && <div className="dm-menu" ref={el => el?.scrollIntoView({ block: 'nearest' })} role="group" aria-label="What to do with this message"><button onClick={() => love(m)}>{m.loved ? <HeartFull size={20}/> : <Heart size={20}/>}{m.loved ? 'Unlike' : 'Like'}</button><button onClick={() => { navigator.clipboard?.writeText(m.content).then(() => toast.success('Copied')); setMenu(null); }}><Copy size={20}/>Copy</button>{!team && <button onClick={() => { setPass(m); setMenu(null); }}><CornerUpRight size={20}/>Pass on</button>}{!team && me && <button onClick={() => { setEdit(m); setText(m.content); setMenu(null); box.current?.focus(); }}><Pencil size={20}/>Edit</button>}{!team && me && <button className="bad" onClick={() => del(m)}><Trash2 size={20}/>{sure ? 'Really?' : 'Delete'}</button>}</div>}
            {m.is_edited && !m.is_deleted && final && <small className="dm-name">Edited</small>}</div></div></Fragment>; })}
      {seen && <small className="dm-seen">Seen</small>}<div ref={end}/></>}</div>
    <footer>{edit && <div className="dm-editing">Editing your message <button onClick={() => { setEdit(null); setText(''); }} aria-label="Stop editing"><X size={18}/></button></div>}
      <div className="dm-box"><textarea ref={box} rows={1} value={text} onChange={e => setText(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} placeholder="Message…" aria-label={`Message ${who.name}`}/>{text.trim() ? <button className="dm-send" data-quiet onClick={() => send()}>{edit ? 'Save' : 'Send'}</button> : <button className="ig-icon" data-quiet onClick={() => send('❤️')} aria-label="Send a heart"><Heart size={27}/></button>}</div></footer>
    {pass && <Modal open onClose={() => setPass(null)} title="Pass on to"><div className="dm-pass">{people.filter(p => p.id !== user.id).map(p => <PassTo key={p.id} p={p} m={pass}/>)}</div></Modal>}</section>;
};
const PassTo = ({ p, m }) => { const [done, setDone] = useState(false); return <div><Avatar initials={p.avatar_initials || p.name[0]} size="md"/><b>{p.name}</b><button className={`ig-btn ${done ? '' : 'main'}`} disabled={done} onClick={async () => { setDone(true); try { await api.post('/messages', { receiver_id: p.id, content: m.content, forwarded_from: m.id }); } catch (e) { setDone(false); toast.error(e.message); } }}>{done ? 'Sent' : 'Send'}</button></div>; };

// Every chat in one place: the team's group on top, then people. On a phone a chat fills the screen.
export const Inbox = () => {
  const { user } = useAuth(), staff = user.role !== 'client', [params] = useSearchParams(), loc = useLocation(), nav = useNavigate(), base = homePath(user.role), to = /teamchat$/.test(loc.pathname) ? 'team' : params.get('to');
  const [people, setPeople] = useState(null), [chats, setChats] = useState([]), [team, setTeam] = useState(null), [q, setQ] = useState(''), [pick, setPick] = useState(false), find = useRef();
  const load = useCallback(() => Promise.all([api.get('/messages/allowed-contacts'), api.get('/messages/conversations'), staff ? api.get('/teamchat').catch(() => []) : []]).then(([a, b, c]) => { setPeople(a); setChats(b); setTeam(c.at(-1) || null); window.dispatchEvent(new Event('fm:read')); }).catch(() => setPeople(p => p || [])), [staff]);
  useEffect(() => { load(); const id = setInterval(() => { if (!document.hidden) load(); }, 15000); return () => clearInterval(id); }, [load]);
  if (!people) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const open = (id) => nav(id === 'team' ? `${base}/teamchat` : `${base}/messages?to=${id}`, { replace: !!to }), of = (id) => id === 'team' ? { id: 'team', name: 'Team chat' } : (() => { const p = people.find(x => x.id === id), c = chats.find(x => x.other_user === id); return p || c ? { id, name: p?.name || c.other_name, initials: p?.avatar_initials || c?.other_initials, role: p?.role || c?.other_role } : null; })();
  const who = to && of(to), fits = (s) => s.toLowerCase().includes(q.trim().toLowerCase()), known = new Set(chats.map(c => c.other_user)), fresh = people.filter(p => p.id !== user.id && !known.has(p.id) && fits(p.name)), old = chats.filter(c => fits(c.other_name));
  return <div className={`dm ${who ? 'open' : ''}`}>
    <aside aria-label="All chats"><header><h1>{user.name}</h1><button className="ig-icon" onClick={() => setPick(true)} aria-label="New message"><Compose size={27}/></button></header>
      <div className="search-bar"><Search size={18}/><input ref={find} value={q} onChange={e => setQ(e.target.value)} placeholder="Search" aria-label="Search people"/></div>
      {!q && people.length > 1 && <div className="stories">{people.filter(p => p.id !== user.id).map(p => <button key={p.id} onClick={() => open(p.id)}><span className={`story-ring ${chats.find(c => c.other_user === p.id)?.unread ? '' : 'seen'}`}><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/></span><small>{p.name.split(' ')[0]}</small></button>)}</div>}
      <h2>Messages</h2>
      {staff && fits('Team chat') && <button className={`dm-chat ${to === 'team' ? 'on' : ''}`} onClick={() => open('team')}><Face id="team"/><span><b>Team chat</b><small>{team ? `${team.sender_id === user.id ? 'You' : team.sender_name?.split(' ')[0]}: ${team.content}` : 'Write to everyone at once'}</small></span>{team && <time>{short(team.created_at)}</time>}</button>}
      {old.map(c => <button key={c.other_user} className={`dm-chat ${to === c.other_user ? 'on' : ''} ${c.unread ? 'new' : ''}`} onClick={() => open(c.other_user)}><Face id={c.other_user} initials={c.other_initials}/><span><b>{c.other_name}</b><small>{c.unread > 1 ? `${c.unread} new messages` : `${c.sender_id === user.id ? 'You: ' : ''}${String(c.last_message).replace('[Message deleted]', 'message deleted')}`}</small></span><time>{short(c.last_at)}</time>{c.unread > 0 && <i aria-label="New"/>}</button>)}
      {fresh.map(p => <button key={p.id} className={`dm-chat ${to === p.id ? 'on' : ''}`} onClick={() => open(p.id)}><Face id={p.id} initials={p.avatar_initials}/><span><b>{p.name}</b><small>Tap to chat</small></span></button>)}
      {!old.length && !fresh.length && q && !fits('Team chat') && <p className="ig-none">Nobody with that name.</p>}</aside>
    {who ? <Thread key={who.id} who={who} people={people} onBack={() => nav(`${base}/messages`, { replace: true })} changed={load}/> : <div className="dm-empty"><span><PaperPlane size={54}/></span><h2>Your messages</h2><p>{staff ? 'Write to one person, or to the whole team.' : 'Write to the people who make your videos.'}</p><button className="ig-btn main" onClick={() => setPick(true)}>Send a message</button></div>}
    {pick && <Modal open onClose={() => setPick(false)} title="New message"><div className="dm-pass">{[...(staff ? [{ id: 'team', name: 'Team chat' }] : []), ...people.filter(p => p.id !== user.id)].map(p => <button key={p.id} onClick={() => { setPick(false); open(p.id); }}><Face id={p.id} initials={p.avatar_initials} size="md"/><b>{p.name}</b><small>{ROLE[p.role] || 'Everyone'}</small></button>)}</div></Modal>}</div>;
};
