import { MusicButton } from './MusicBox';
import { OpeningFilm } from './OpeningFilm';
import { loadFaces } from '../lib/faces';
import { sawPage, startTrail } from '../lib/track';
import { Suspense, useState, useRef, useEffect, useCallback } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, Bell, Eye, Heart, Menu, PaperPlane, Plus, Question, Search, Timer, Trash2, X } from '../lib/icons';
import { motion } from 'motion/react';
import { Sidebar } from './Sidebar';
import { allPages, homePath, placeOf } from '../lib/worlds';
import { Views } from './Views';
import { MobileNav, MenuSheet } from './MobileNav';
import { LookSwitch } from './StyleSwitch';
import { Tour } from './Tour';
import { ThemeButton, ThemeSwitch } from './ThemeSwitch';
import { Spinner, timeAgo } from './ui';
import { api, stale, warm, viewAsTeam, viewingAsTeam } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { clock, useWorkspace } from '../context/WorkspaceContext';
import { CommandBar } from './CommandBar';
import { NewTask } from './NewTask';
import { useFeed } from '../lib/look';
import { FeedDock, FeedSide } from './feed/Shell';
import { Activity } from './feed/Activity';
import { TaskSheet } from './TaskSheet';
import { GiveSheet } from './Give';
import { keepOn } from '../lib/push';
import { play } from '../lib/sound';
import { FocusMode } from './FocusMode';
import { Intro } from './Intro';
import { mondayOf } from '../lib/posting';
import { tasksChanged, today } from '../lib/tasks';
import { labelTables, tellFrame } from '../lib/phone';
import { travel } from '../lib/transitions';
import { ScenePicker } from './ScenePicker';

const MAP_PAGES = /^\/admin\/(team|brand)-map/;
const OWN_TITLE = /^\/(admin|professional|client)(\/(brands|crew)\/.+)?\/?$/; // a brand, a person and Home bring their own heading

const NotifPanel = ({ onClose, onCountChange, feed }) => {
  const [notifs, setNotifs] = useState([]);
  const ref = useRef();
  const navigate = useNavigate();
  const { user } = useAuth(), { setTaskId } = useWorkspace();

  useEffect(() => {
    api.get('/notifications').then(setNotifs).catch(() => {});
    const h = (e) => { if (ref.current && !ref.current.contains(e.target)) onClose(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [onClose]);

  const markRead = async (n) => {
    await api.put(`/notifications/${n.id}/read`).catch(() => {});
    setNotifs(p => p.map(x => x.id === n.id ? { ...x, is_read: true } : x));
    onCountChange?.();
    if (n.link) {
      const [page, more] = n.link.split('/').filter(Boolean).pop().split('?'), home = homePath(user.role), task = new URLSearchParams(more).get('task');
      if (task) { setTaskId(task); onClose(); return; }
      const known = allPages(user).some(i => i.to === `${home}/${page}`) || ['teamchat', 'projects'].includes(page);
      navigate(known ? `${home}/${page}${more ? `?${more}` : ''}` : home); onClose();
    }
  };

  const clearOne = async (e, id) => {
    e.stopPropagation();
    await api.delete(`/notifications/${id}`).catch(() => {});
    setNotifs(p => p.filter(x => x.id !== id));
    onCountChange?.();
  };

  const clearAll = async () => {
    await api.delete('/notifications').catch(() => {});
    setNotifs([]);
    onCountChange?.();
  };

  const markAll = async () => {
    await api.put('/notifications/read-all').catch(() => {});
    setNotifs(p => p.map(n => ({ ...n, is_read: true })));
    onCountChange?.();
  };

  if (feed) return <div className="notif-panel ig-activity" role="region" aria-label="Notifications" ref={ref}><Activity notifs={notifs} open={markRead} clear={clearOne} readAll={markAll} clearAll={clearAll} onClose={onClose}/></div>;
  return (
    <div className="notif-panel" ref={ref}>
      <div className="notif-panel-header">
        <span>Notifications</span>
        <div style={{ display: 'flex', gap: '0.35rem' }}>
          <button className="btn btn-ghost btn-sm" onClick={markAll}>Read all</button>
          <button className="btn btn-ghost btn-sm" onClick={clearAll}>
            <Trash2 size={14} /> Clear
          </button>
        </div>
      </div>
      {notifs.length === 0
        ? <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text3)', fontSize: '0.82rem' }}>All caught up ✓</div>
        : notifs.map(n => (
          <div key={n.id} className={`notif-item ${!n.is_read ? 'unread' : ''}`}
            onClick={() => markRead(n)}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div className="notif-item-title">{n.title}</div>
              <button className="notif-x" onClick={(e) => clearOne(e, n.id)} aria-label="Clear this notification"><X size={14}/></button>
            </div>
            <div className="notif-item-msg">{n.message}</div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div className="notif-item-time">{timeAgo(n.created_at)}</div>
            </div>
          </div>
        ))
      }
    </div>
  );
};

const typing = (el) => el?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el?.tagName);

export const AppLayout = ({ children }) => {
  const { user } = useAuth();
  const { taskId, setTaskId, give, setGive, panel, setPanel, closePanel, focus, focusLeft, setFocusOpen } = useWorkspace();
  const loc = useLocation();
  const navigate = useNavigate();
  const [notifOpen, setNotifOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [mail, setMail] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const area = useRef();
  const closeGive = useCallback(() => setGive(null), [setGive]);
  const closeTask = useCallback(() => setTaskId(null), [setTaskId]);
  const closeNotif = useCallback(() => setNotifOpen(false), []);
  const base = homePath(user.role);
  const feed = useFeed(), onScene = false;
  useEffect(() => { document.documentElement.toggleAttribute('data-feed', feed); return () => document.documentElement.removeAttribute('data-feed'); }, [feed]);
  const onMap = MAP_PAGES.test(loc.pathname);
  const world = placeOf(user, loc.pathname), page = world?.pages.find(t => t.to === loc.pathname) || allPages(user).find(t => t.to === loc.pathname), alone = OWN_TITLE.test(loc.pathname);
  const title = /\/brands\/./.test(loc.pathname) ? 'Brand' : world?.label || page?.label || 'Filmelo', atTop = loc.pathname === base || !!page || /teamchat$/.test(loc.pathname);
  // Back goes where you came from; opened directly, it goes up to the world this page is in
  const back = () => { if (window.history.state?.idx > 0) navigate(-1); else navigate(world?.to || base); };

  const loadUnread = () => {
    api.get('/notifications').then(d => { const n = d.filter(x => !x.is_read).length; setUnread(n); n ? navigator.setAppBadge?.(n).catch(() => {}) : navigator.clearAppBadge?.().catch(() => {}); }).catch(() => {});
  };
  useEffect(() => { loadUnread(); window.scrollTo(0, 0); tellFrame(); }, [loc.pathname]);
  // New messages, for the little number on the paper plane
  useEffect(() => {
    if (user.role === 'client') return undefined;
    const ask = () => { if (!document.hidden) api.get('/messages/unread/count').then(r => setMail(r.count)).catch(() => {}); };
    ask(); const id = setInterval(ask, 20000); window.addEventListener('fm:read', ask); return () => { clearInterval(id); window.removeEventListener('fm:read', ask); };
  }, [user.role]);
  useEffect(() => labelTables(area.current), []);
  // Phone notifications: a soft sound and a fresh list while the app is open, and the right page when one is tapped
  useEffect(() => {
    keepOn();
    const on = (e) => {
      if (e.data?.type === 'push') { stale(); play('notify'); loadUnread(); tasksChanged(); }
      if (e.data?.type === 'go' && /^\/(?!\/)/.test(e.data.url || '')) navigate(e.data.url);
    };
    navigator.serviceWorker?.addEventListener('message', on);
    return () => navigator.serviceWorker?.removeEventListener('message', on);
  }, [navigate]);
  // What others change shows up by itself: ask for one short code now and then, and look again only when it is different
  useEffect(() => {
    if (user.role === 'client') return undefined;
    let was = null, busy = false;
    const look = async () => { if (busy || document.hidden || document.querySelector('.kb.is-dragging')) return; busy = true; try { const { pulse } = await api.get('/board/pulse'); if (was && pulse !== was) { stale(); tasksChanged(); loadUnread(); } was = pulse; } catch { /* offline for a moment */ } finally { busy = false; } };
    look(); const id = setInterval(look, 12000); document.addEventListener('visibilitychange', look); return () => { clearInterval(id); document.removeEventListener('visibilitychange', look); };
  }, [user.role]);
  // Load the everyday pages ahead of time, once the first one has settled
  useEffect(() => {
    if (user.role === 'client') return undefined;
    const id = setTimeout(() => warm(['/tasks', '/users', '/deliverables', '/brands', `/posting?from=${mondayOf(today())}&days=7`, '/board', '/brands/progress', '/posting/coming', '/projects', ...(user.role === 'admin' ? ['/clients'] : [])]), 1500);
    return () => clearTimeout(id);
  }, [user.role]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 48);
    onScroll(); window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  useEffect(() => { document.title = `${title} · Filmelo`; }, [title]);
  useEffect(() => { loadFaces(user); startTrail(); }, [user.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const where = [world?.label, page?.label !== world?.label && page?.label].filter(Boolean).join(': ') || title;
  useEffect(() => { sawPage(loc.pathname + (new URLSearchParams(loc.search).get('task') ? '?task' : ''), where); }, [loc.pathname, loc.search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Every inside link travels with a transition from the studio guide
  useEffect(() => {
    const onClick = (e) => {
      const link = e.target.closest?.('a[href^="/"]');
      if (!link || link.closest('[data-moved]') || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || link.target || link.hasAttribute('download')) return;
      const to = link.getAttribute('href');
      e.preventDefault();
      if (to === loc.pathname + loc.search) { setPanel(null); return; }
      travel(() => { setPanel(null); navigate(to); }, { from: loc.pathname, to: to.split('?')[0], link, event: e, world: placeOf(user, to.split('?')[0])?.key, was: world?.key });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [loc, navigate, setPanel, user, world]);

  // Keyboard: Ctrl/Cmd+K or / to search, C to create, T, B and P for Tasks, Brands and Posts
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPanel('command'); return; }
      if (e.ctrlKey || e.metaKey || e.altKey || typing(e.target) || document.querySelector('[role="dialog"]')) return;
      const k = e.key.toLowerCase();
      if (k === '/') { e.preventDefault(); setPanel('command'); }
      else if (k === 'c' && user.role === 'admin') { e.preventDefault(); setPanel('create'); }
      else if (user.role !== 'client' && 'tbp'.includes(k)) { const to = { t: `${base}/tasks`, b: `${base}/work`, p: `${base}/posting` }[k]; if (to !== loc.pathname) travel(() => navigate(to), { from: loc.pathname, to }); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [base, loc.pathname, navigate, setPanel, user.role]);

  return (
    <div data-w={world?.tone} className={`app-layout ${feed ? 'feed' : ''} ${loc.pathname === base ? 'at-home' : ''} ${atTop ? 'at-top' : ''} ${onScene ? 'on-scene' : ''} ${onMap ? 'on-map' : ''} ${scrolled ? 'scrolled' : ''} ${!onScene && !alone ? 'has-place' : ''}`}>
{!feed && <div className={`scene ${onScene ? '' : 'soft'}`} aria-hidden="true">{!onScene && [0, 1, 2, 3].map(i => <i key={i}/>)}</div>}
      {feed ? <FeedSide mail={mail}/> : <Sidebar mail={mail}/>}
      <div className="main-area" ref={area}>
        <header className="topbar">
          {atTop && (!feed || loc.pathname === base) ? <Link to={base} className="topbar-logo" aria-label="Go to your home page">{feed ? <span className="ig-word">Filmelo</span> : <div className="fm-logo-mark"/>}</Link>
            : feed && atTop ? null : <button className="back-btn" onClick={back} aria-label="Back"><ArrowLeft size={20}/><span>Back</span></button>}
          <div className="topbar-title">{title}</div>
          <button className="search-open" onClick={() => setPanel('command')} aria-label="Search or jump to">
            <Search size={18}/><span>Search or jump to…</span><kbd>Ctrl K</kbd>
          </button>
          <div className="topbar-actions">
            {viewingAsTeam() && <button className="focus-pill" onClick={() => viewAsTeam(false)}><Eye size={16}/><span>Viewing as others</span><X size={15}/></button>}
            {focus && <button className="focus-pill" onClick={() => setFocusOpen(true)} aria-label="Back to focus session"><Timer size={16}/>{clock(focusLeft)}</button>}
            {user.role === 'admin' && <button className="btn btn-primary create-btn" data-tour="new" onClick={() => setPanel('create')}><Plus size={18}/> New task</button>}
            {user.role !== 'client' && <LookSwitch/>}<MusicButton/><span className="only-wide"><ThemeSwitch/></span><ThemeButton/>
            {<button className="topbar-icon-btn tour-btn" data-tour="tour" onClick={() => window.dispatchEvent(new Event('fm:tour'))} aria-label="Tutorial"><Question size={feed ? 27 : 23}/><span>Tutorial</span></button>}
            <div style={{ position: 'relative' }}>
              <button className="topbar-icon-btn" data-tour="bell" onMouseDown={e => e.stopPropagation()} onClick={() => setNotifOpen(o => !o)}
                aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} aria-expanded={notifOpen}>
                {feed ? <Heart size={28}/> : <Bell size={18}/>}{unread > 0 && <span className="notif-dot"/>}
              </button>
              {notifOpen && <NotifPanel feed={feed} onClose={closeNotif} onCountChange={loadUnread}/>}
            </div>
            {feed && <Link to={`${base}/messages`} className="topbar-icon-btn dm-link" data-tour="chat" aria-label={mail ? `Messages, ${mail} unread` : 'Messages'}><PaperPlane size={27}/>{mail > 0 && <em className="dm-count">{mail > 9 ? '9+' : mail}</em>}</Link>}
            {user.role === 'client' && <button className="topbar-icon-btn menu-btn" data-tour="menu" onClick={() => setPanel('menu')} aria-label="Open menu"><Menu size={20}/></button>}
          </div>
        </header>

        {!alone && <div className="place-head"><div className="place-title">{title}</div></div>}
        {!alone && world?.pages.length > 1 && page && <Views place={world}/>}
        <motion.main key={loc.pathname} className="page" initial={false} animate={{ opacity: 1, y: 0 }} transition={{ duration: .35, ease: [.16, 1, .3, 1] }}>
          <Suspense fallback={<div className="center-pad"><Spinner size="spinner-lg"/></div>}>{children}</Suspense>
        </motion.main>
        {feed ? <FeedDock/> : <MobileNav/>}
      </div>

      {panel === 'menu' && <MenuSheet onClose={closePanel}/>}
      {panel === 'command' && <CommandBar/>}
      {panel === 'scenes' && <ScenePicker/>}
      {(panel === 'create' || panel?.create) && <NewTask start={panel.create} onClose={closePanel}/>}
      {taskId && user.role !== 'client' && <TaskSheet key={taskId} id={taskId} onClose={closeTask}/>}
      {give && user.role === 'admin' && <GiveSheet give={give} onClose={closeGive}/>}
      <FocusMode/>
      <Tour/>
      <OpeningFilm user={user}/>
      <Intro/>
    </div>
  );
};
