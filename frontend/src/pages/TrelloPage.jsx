import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useSearchParams } from 'react-router-dom';
import { DndContext, DragOverlay, MouseSensor, TouchSensor, closestCenter, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { useGet } from '../lib/useGet';
import { celebrate } from '../lib/celebrate';
import { play } from '../lib/sound';
import { Archive, Plus, Search, Sliders, X } from '../lib/icons';
import { isFree, tasksChanged } from '../lib/tasks';
import { homePath } from '../lib/worlds';
import { ActiveSwitch, ChooseActive, useActive } from '../components/ActiveOnly';
import { BrandFace } from '../components/BrandFace';
import { Rename, renameCard } from '../components/Rename';
import { BoardCard } from '../components/CardFace';
import { CardSheet } from '../components/CardSheet';
import { Modal, Spinner, timeAgo, toast } from '../components/ui';

const rest = (c) => c.stage !== 'done' && c.items?.length ? 0 : 1; // work still to do comes first
const renamed = (c, title) => renameCard(c.id)(title);
const freeIn = (c) => c.stage === 'done' ? 0 : (c.items || []).filter(isFree).length;
const Slot = memo(({ c, people, onOpen, onDone, can, line, free, onTask, onRename }) => {
  const drag = useDraggable({ id: c.id, data: { c }, disabled: !can }), drop = useDroppable({ id: `c:${c.id}`, data: { card: c.id }, disabled: !can });
  return <div ref={(n) => { drag.setNodeRef(n); drop.setNodeRef(n); }} {...(can ? drag.listeners : {})} className={`kc-slot ${drag.isDragging ? 'dragging' : ''} ${line ? `line-${line}` : ''} ${can ? 'can' : ''}`}><BoardCard c={c} people={people} onOpen={onOpen} onDone={onDone} free={free} onTask={onTask} onRename={onRename}/></div>;
});

const List = memo(({ l, people, home, admin, drop, onOpen, onDone, onNew, i, free, onTask }) => {
  const { setNodeRef } = useDroppable({ id: `l:${l.key}`, data: { list: l.key }, disabled: !admin }), here = drop?.list === l.key, left = l.cards.reduce((n, c) => n + freeIn(c), 0);
  return <section id={`list-${l.key}`} className={`kl ${here ? 'over' : ''} ${l.brand && !l.brand.active ? 'rest' : ''}`} aria-label={l.name} style={{ '--b': l.brand?.color || 'var(--text4)', '--i': Math.min(i, 8) }}>
    <header>{l.brand && <BrandFace brand={l.brand} size={42}/>}<div>{l.brand?.open ? <Link to={`${home}/brands/${l.brand.id}`}>{l.name}</Link> : <b>{l.name}</b>}<small>{l.brand && !l.brand.active ? 'Resting' : left ? `${left} free to take` : l.cards.some(c => c.items?.length) ? 'Everything has a person' : 'Nothing open'}</small></div>{admin && l.brand && <Rename name={l.name} what="brand" onSave={async name => { await api.put(`/brands/${l.brand.id}`, { name }); tasksChanged(); }}/>}</header>
    <div className="kl-cards" ref={setNodeRef}>{l.cards.map((c, n) => <Slot key={c.id} c={c} people={people} onOpen={onOpen} onDone={admin ? onDone : null} free={free} onTask={onTask} onRename={admin ? renamed : null} can={admin} line={here ? drop.after === c.id ? 'after' : !drop.after && n === 0 ? 'before' : null : null}/>)}{!l.cards.length && <p className={`kl-none ${here ? 'on' : ''}`}>{here ? 'Drop it here' : 'No cards yet.'}</p>}</div>
    {admin && (l.brand ? <button className="add-card-btn" onClick={() => onNew(l.brand)}><Plus size={18} strokeWidth={3}/> New project</button> : null)}</section>;
});

const Away = ({ onClose }) => {
  const [list, setList] = useState(null); useEffect(() => { api.get('/board/away').then(setList).catch(e => toast.error(e.message)); }, []);
  const back = async (c) => { try { await api.put(`/board/away/${c.id}`, { away: false }); setList(l => l.filter(x => x.id !== c.id)); tasksChanged(); toast.success(`${c.title} is back on the board`); } catch (e) { toast.error(e.message); } };
  return <Modal open onClose={onClose} title="Put away">{!list ? <div className="center-pad"><Spinner/></div> : list.length ? <div className="few">{list.map(c => <div className="line" key={c.id}><span className="line-text"><b>{c.title}</b><small>{c.list}</small></span><button className="btn btn-secondary btn-sm" onClick={() => back(c)}>Bring back</button></div>)}</div> : <p className="quiet">Nothing has been put away.</p>}</Modal>;
};

export const TrelloPage = () => {
  const { user } = useAuth(), admin = user.role === 'admin', home = homePath(user.role), got = useGet(['/board', '/users']), [params, setParams] = useSearchParams(), open = params.get('card');
  const [lists, setLists] = useState(() => got?.[0].lists || null), [q, setQ] = useState(null), [active, setActive] = useActive(), [drag, setDrag] = useState(null), [drop, setDrop] = useState(null), [sheet, setSheet] = useState(null), board = useRef(), now = useRef(); now.current = lists;
  useEffect(() => { if (got) setLists(got[0].lists); }, [got]);
  const people = useMemo(() => new Map((got?.[1] || []).map(u => [u.id, u])), [got]);
  const known = useMemo(() => [...new Map((lists || []).flatMap(l => l.cards.flatMap(c => c.labels)).map(t => [t.n.toLowerCase(), t])).values()].slice(0, 30), [lists]);
  const openCard = useCallback((id) => setParams(p => { const n = new URLSearchParams(p); id ? n.set('card', id) : n.delete('card'); return n; }, { replace: true, preventScrollReset: true }), [setParams]);
  const onDone = useCallback(async (c, e) => {
    const stage = c.stage === 'done' ? 'in_progress' : 'done', r = e.currentTarget.getBoundingClientRect(), put = (s) => setLists(ls => ls.map(l => ({ ...l, cards: l.cards.map(x => x.id === c.id ? { ...x, stage: s } : x) })));
    put(stage); if (stage === 'done') celebrate(r.left + r.width / 2, r.top); else play('stage', 1);
    try { await api.put(`/board/cards/${c.id}`, { stage }); tasksChanged(); } catch (err) { put(c.stage); toast.error(err.message); }
  }, []);
  const { setPanel, setTaskId } = useWorkspace(), [free, setFree] = useState(false), onNew = useCallback((b) => setPanel({ create: { kind: 'project', client_id: b.client_id } }), [setPanel]);
  // Your own video opens as your task; anyone else's opens its card
  const onTask = useCallback((v) => { if (!admin && v.assigned_to !== user.id) return false; setTaskId(v.id); return true; }, [admin, user.id, setTaskId]);
  const sensors = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }));
  const hits = useCallback((a) => { const p = pointerWithin(a); const card = p.find(h => String(h.id).startsWith('c:') && h.id !== `c:${a.active.id}`); if (card) return [card];
    // Between two cards counts as the nearest one; below the last card is the end of the list
    if (p.length) { const q = a.pointerCoordinates, near = a.droppableContainers.filter(d => String(d.id).startsWith('c:') && d.id !== `c:${a.active.id}`).map(d => ({ d, r: a.droppableRects.get(d.id) })).filter(({ r }) => r && q.x >= r.left && q.x <= r.right); const under = near.some(({ r }) => r.bottom > q.y), best = near.sort((x, y) => Math.min(Math.abs(x.r.top - q.y), Math.abs(x.r.bottom - q.y)) - Math.min(Math.abs(y.r.top - q.y), Math.abs(y.r.bottom - q.y)))[0]; return under && best ? [{ id: best.d.id, data: { droppableContainer: best.d, value: 0 } }] : p; }
    return closestCenter({ ...a, droppableContainers: a.droppableContainers.filter(d => String(d.id).startsWith('l:')) }); }, []);
  // Where it would land: above or below the card under it, or at the end of a list
  const over = ({ active: a, over: o }) => {
    if (!o) { setDrop(null); return; }
    const d = o.data.current; let next;
    if (d.list) { const l = now.current.find(x => x.key === d.list), rest = l.cards.filter(c => c.id !== a.id); next = { list: d.list, after: rest[rest.length - 1]?.id || null }; }
    else { const l = now.current.find(x => x.cards.some(c => c.id === d.card)), rest = l.cards.filter(c => c.id !== a.id), i = rest.findIndex(c => c.id === d.card), r = a.rect.current.translated; if (i < 0) return; const low = r && r.top + r.height / 2 > o.rect.top + o.rect.height / 2; next = { list: l.key, after: low ? rest[i].id : rest[i - 1]?.id || null }; }
    setDrop(p => p?.list === next.list && p.after === next.after ? p : next);
  };
  const end = async ({ active: a }) => {
    const to = drop, c = a.data.current.c, before = lists; setDrag(null); setDrop(null); if (!to) return;
    const from = lists.find(l => l.cards.some(x => x.id === c.id));
    const next = lists.map(l => { let cards = l.cards.filter(x => x.id !== c.id); if (l.key === to.list) { const i = to.after ? cards.findIndex(x => x.id === to.after) + 1 : 0; cards = [...cards.slice(0, i), { ...c, brand_id: l.brand?.id || null }, ...cards.slice(i)]; } return { ...l, cards }; });
    setLists(next); play('drop'); navigator.vibrate?.(14);
    try { await api.put(`/board/cards/${c.id}/move`, { list: to.list, after: to.after }); if (from.key !== to.list) { tasksChanged(); toast.success(`Moved to ${next.find(l => l.key === to.list).name}`); } } catch (e) { setLists(before); toast.error(e.message); }
  };
  if (!lists) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const find = (q || '').trim().toLowerCase(), brands = lists.filter(l => l.brand), all = lists.reduce((n, l) => n + (l.brand?.active ? l.cards.reduce((m, c) => m + freeIn(c), 0) : 0), 0);
  const base = lists.filter(l => !admin || !active || l.brand?.active).map(l => free ? { ...l, cards: l.cards.filter(freeIn) } : admin ? l : { ...l, cards: [...l.cards].sort((a, b) => rest(a) - rest(b)) }).filter(l => !free || l.cards.length);
  const shown = !find ? base : base.map(l => l.name.toLowerCase().includes(find) ? l : { ...l, cards: l.cards.filter(c => `${c.title} ${c.labels.map(x => x.n).join(' ')} ${c.people.map(p => people.get(p)?.name).join(' ')} ${(c.items || []).map(v => `${v.title} ${v.assignee_name || ''}`).join(' ')}`.toLowerCase().includes(find)) }).filter(l => l.cards.length);
  const go = (key) => { const el = document.getElementById(`list-${key}`), b = board.current; b.scrollTo({ left: el.offsetLeft - b.offsetLeft - (b.clientWidth - el.offsetWidth) / (innerWidth < 769 ? 2 : 1e9), behavior: 'smooth' }); };
  return (
    <div className="kb-page">
      <div className="kb-top"><div className="pick-one" role="group" aria-label="What to show"><button aria-pressed={!free} onClick={() => setFree(false)}>Everything</button><button aria-pressed={free} onClick={() => setFree(true)}>Free to take <b>{all}</b></button></div>{admin && <ActiveSwitch on={active} set={setActive} active={brands.filter(l => l.brand.active).length} all={lists.length}/>}
        <div className="kb-more"><button className="task-find" onClick={() => setQ(q === null ? '' : null)} aria-label={q === null ? 'Find a card' : 'Stop searching'}>{q === null ? <Search size={20}/> : <X size={20}/>}</button>{admin && <><button className="task-find" onClick={() => setSheet('active')} aria-label="Choose active clients" title="Choose active clients"><Sliders size={20}/></button><button className="task-find" onClick={() => setSheet('away')} aria-label="Cards put away" title="Cards put away"><Archive size={20}/></button></>}</div>
        {q !== null && <div className="search-bar"><Search size={16}/><input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Find a video, project or person" aria-label="Find a card"/></div>}</div>
      {shown.length > 2 && <nav className="kb-jump" aria-label="Go to a client">{shown.map(l => <button key={l.key} onClick={() => go(l.key)} aria-label={l.name} title={l.name}>{l.brand ? <BrandFace brand={l.brand} size={46}/> : <span>{l.name[0]}</span>}</button>)}</nav>}
      {!shown.length ? <div className="card"><p>{find ? 'Nothing matches that.' : free ? 'Every video has a person right now.' : lists.length ? 'No client is marked active.' : admin ? 'The board appears here once ORION has read Trello.' : 'Nothing is on the board yet.'}</p></div> :
        <DndContext sensors={sensors} collisionDetection={hits} autoScroll={{ threshold: { x: .12, y: .12 } }} onDragStart={({ active: a }) => { setDrag(a.data.current.c); play('open'); navigator.vibrate?.(12); }} onDragMove={over} onDragCancel={() => { setDrag(null); setDrop(null); }} onDragEnd={end}>
          <div className={`kb ${drag ? 'is-dragging' : ''}`} ref={board}>{shown.map((l, i) => <List key={l.key} l={l} i={i} people={people} home={home} admin={admin} drop={drop?.list === l.key ? drop : null} onOpen={openCard} onDone={onDone} onNew={onNew} free={free} onTask={onTask}/>)}</div>
          {createPortal(<DragOverlay dropAnimation={null} zIndex={400}>{drag && <BoardCard c={drag} people={people} lifted/>}</DragOverlay>, document.body)}
        </DndContext>}
      {admin && got?.[0].read_at && <p className="fresh">ORION read Trello {timeAgo(got[0].read_at)}. Changes you make here stay in Filmelo.</p>}
      {open && <CardSheet key={open} id={open} known={known} onClose={() => openCard(null)}/>}
      {sheet === 'active' && <ChooseActive brands={brands.map(l => l.brand)} onClose={() => setSheet(null)}/>}
      {sheet === 'away' && <Away onClose={() => setSheet(null)}/>}
    </div>
  );
};
