import { useMemo, useRef, useState } from 'react';
import { At } from '../lib/icons';
import { SaveBar } from './EditField';
import { Avatar, toast } from './ui';

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), AT = /(^|\s)@([^@\n]{0,30})$/;
// Write something and call people over. Type @, or press it, then tap a name: they get a notification.
export const MentionBox = ({ team, me, placeholder, label, send, button }) => {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), box = useRef(), others = team.filter(p => p.id !== me.id), at = AT.exec(v), hit = at ? others.filter(p => p.name.toLowerCase().startsWith(at[2].toLowerCase())) : [];
  const pick = (p) => { setV(o => `${o.replace(/@([^@\n]{0,30})$/, '')}@${p.name} `); box.current.focus(); };
  const go = async () => { if (!v.trim() || busy) return; setBusy(true); try { const low = v.toLowerCase(); await send(v.trim(), others.filter(p => low.includes(`@${p.name.toLowerCase()}`)).map(p => p.id)); setV(''); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  return <div className={`talk ${v.trim() ? 'is-dirty' : ''}`}><div className="talk-in"><textarea ref={box} className="form-textarea" rows={v ? 3 : 1} value={v} onChange={e => setV(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); go(); } }} placeholder={placeholder} aria-label={label}/>{others.length > 0 && <button type="button" className="at-btn" aria-label="Mention someone" title="Mention someone" onClick={() => { setV(o => AT.test(o) ? o : `${o}${o && !/\s$/.test(o) ? ' ' : ''}@`); box.current.focus(); }}><At size={22}/></button>}</div>
    {hit.length > 0 && <div className="picks at-list" role="group" aria-label="Mention">{hit.map(p => <button type="button" key={p.id} className="pick" onClick={() => pick(p)}><Avatar initials={p.avatar_initials || p.name[0]} size="sm"/> {p.name}</button>)}</div>}
    {v.trim() && <SaveBar label={button} busy={busy} onSave={go} onCancel={() => setV('')}/>}</div>;
};
// The words, with every name that was called standing out
export const useNames = (team) => useMemo(() => new RegExp(`(${team.map(p => `@${esc(p.name)}`).sort((a, b) => b.length - a.length).join('|') || '$^'})`, 'gi'), [team]);
export const Said = ({ text, names }) => String(text).split(names).map((s, i) => i % 2 ? <mark key={i}>{s}</mark> : s);
