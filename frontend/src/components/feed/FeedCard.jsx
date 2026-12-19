import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bubble, Check, Heart, HeartFull, MoreDots, PaperPlane, Redo } from '../../lib/icons';
import { useWorkspace } from '../../context/WorkspaceContext';
import { prettyDay } from '../../lib/tasks';
import { BrandFace } from '../BrandFace';
import { PostSheet, big } from '../PostLine';
import { dueWords, isLate } from '../TaskLine';
import { PrivateTag } from '../ui';
import { Poster } from './Poster';

const first = (n) => n?.split(' ')[0];
const useDouble = (go) => { const last = useRef(0), [burst, setBurst] = useState(0); return [burst, (e) => { const now = Date.now(); if (now - last.current < 320) { last.current = 0; setBurst(now); go?.(e); } else last.current = now; }]; };
const Pop = ({ k }) => k ? <span className="heart-pop" key={k} aria-hidden="true"><HeartFull size={120}/></span> : null;

// Something that needs you, shown like a post. One clear button; double tap does the same thing.
export const NeedCard = ({ x, kind, admin, base, setStatus, ready }) => {
  const { setTaskId, setGive } = useWorkspace(), { t } = x, b = x.brand, [busy, setBusy] = useState(false);
  const act = { review: ['Approve', (e) => setStatus(t, 'done', at(e))], due: ['Mark done', (e) => setStatus(t, 'done', at(e))], tasks: ['Mark done', (e) => setStatus(t, 'done', at(e))], nobody: ['Assign', () => setGive({ list: [t] })], posting: ['It’s ready', () => ready(x)] }[kind];
  const at = (e) => { const r = e.currentTarget.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  const go = (e) => { if (busy) return; if (kind !== 'nobody') setBusy(true); act[1](e); setTimeout(() => setBusy(false), 1500); }, [burst, tap] = useDouble(go);
  const tag = { review: 'To review', due: isLate(t || {}) ? 'Late' : 'Due today', tasks: 'Up next', nobody: 'Needs a person', posting: 'Get ready' }[kind];
  const line = kind === 'review' ? <><b>{first(t.assignee_name) || 'Someone'}</b> finished this and is waiting for your yes.</> : kind === 'posting' ? <><b>{b.name}</b> posts {x.s.days === 0 ? 'today' : x.s.days === 1 ? 'tomorrow' : `on ${prettyDay(x.s.date, { weekday: 'long' })}`} and has no video yet.</> : kind === 'nobody' ? <>Nobody has this yet. Who should make it?</> : <><b>{t.assignee_name ? first(t.assignee_name) : 'You'}</b> {t.status === 'in_progress' ? 'is making this' : 'has this next'}.</>;
  return <article className={`ig-post need k-${kind}`} aria-label={t?.title || b.name}>
    <header>{b ? <Link to={`${base}/brands/${b.id}`}><BrandFace brand={b} size={38}/></Link> : <span className="ig-blank"/>}<div>{b ? <Link to={`${base}/brands/${b.id}`}><b>{b.name}</b></Link> : <b>{t.project_title || 'No client'}</b>}<small className={t && isLate(t) ? 'late' : ''}>{t ? dueWords(t) || 'No date' : `Posts ${prettyDay(x.s.date, { weekday: 'long', day: 'numeric', month: 'short' })}`}</small></div><PrivateTag on={t?.is_private}/>{t && <button className="ig-icon" onClick={() => setTaskId(t.id)} aria-label={`Open ${t.title}`}><MoreDots size={24}/></button>}</header>
    <div className="ig-media" data-quiet onClick={tap}><Poster brand={b} title={t?.title || 'Next video'} tag={tag} seed={x.key}/><Pop k={burst}/></div>
    <div className="ig-acts"><button className="ig-icon" data-quiet onClick={go} aria-label={`${act[0]}: ${t?.title || b.name}`}><Heart size={29}/></button>{t && <button className="ig-icon" onClick={() => setTaskId(t.id)} aria-label={`Comment on ${t.title}`}><Bubble size={29}/></button>}{t && admin && <button className="ig-icon" onClick={() => setGive({ list: [t] })} aria-label={`Give ${t.title} to someone`}><PaperPlane size={28}/></button>}
      <span>{kind === 'review' && <button className="ig-btn" data-quiet onClick={e => setStatus(t, 'in_progress', at(e))}><Redo size={17}/> Send back</button>}<button className="ig-btn main" data-quiet onClick={go}>{kind !== 'nobody' && <Check size={17} strokeWidth={3.4}/>} {act[0]}</button></span></div>
    <p>{line}</p></article>;
};

// Something that went out
export const PostedCard = ({ p, brand, base }) => {
  const [open, setOpen] = useState(false), text = String(p.caption || '').split('\n').map(s => s.trim()).find(Boolean) || p.type, s = p.stats || {};
  return <article className="ig-post out" aria-label={text}><header><Link to={`${base}/brands/${brand.id}?tab=posted`}><BrandFace brand={brand} size={38}/></Link><div><Link to={`${base}/brands/${brand.id}?tab=posted`}><b>{brand.name}</b></Link><small>{p.type}, {prettyDay(p.day, { weekday: 'short', day: 'numeric', month: 'short' })}</small></div><button className="ig-icon" onClick={() => setOpen(true)} aria-label="Open this post"><MoreDots size={24}/></button></header>
    <button className="ig-media" onClick={() => setOpen(true)} aria-label={`Open ${text}`}><Poster brand={brand} title={text} seed={p.id} src={p.picture}/></button>
    <div className="ig-nums">{s.views > 0 && <span><b>{big(s.views)}</b> views</span>}{s.likes > 0 && <span><b>{big(s.likes)}</b> likes</span>}{s.comments > 0 && <span><b>{big(s.comments)}</b> comments</span>}</div>
    <p className="ig-cap"><b>{brand.name}</b> {text}</p>{open && <PostSheet p={p} brand={brand} onClose={() => setOpen(false)}/>}</article>;
};
