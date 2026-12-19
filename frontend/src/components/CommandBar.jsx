import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Briefcase, Building2, CheckSquare, Image, Moon, Plus, Search, Timer, Videos } from '../lib/icons';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { travel } from '../lib/transitions';
import { allPages, homePath } from '../lib/worlds';

// One box for everything: pages, tasks, projects, clients and quick actions
export const CommandBar = () => {
  const { user, toggleTheme } = useAuth();
  const { closePanel, setPanel, setTaskId, startFocus } = useWorkspace();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [data, setData] = useState({ tasks: [], projects: [], clients: [] });
  const [at, setAt] = useState(0);
  const list = useRef();
  const role = user.role, base = homePath(role);

  useEffect(() => {
    const get = (p) => api.get(p).catch(() => []);
    Promise.all([role === 'client' ? [] : get('/tasks'), get('/projects'), role === 'client' ? [] : get('/brands')])
      .then(([tasks, projects, clients]) => setData({ tasks, projects, clients }));
  }, [role]);

  const items = useMemo(() => {
    const go = (to) => () => travel(() => { closePanel(); nav(to); }, { from: '/x/x', to });
    const actions = [
      role === 'admin' && { label: 'New task', hint: 'C', icon: Plus, run: () => setPanel('create') },
      role !== 'client' && { label: 'Start a 25 minute focus session', icon: Timer, run: () => { closePanel(); startFocus(null); } },
      { label: 'Change the landscape', icon: Image, run: () => setPanel('scenes') },
      { label: 'Switch light or dark', icon: Moon, run: () => { toggleTheme(); closePanel(); } },
    ].filter(Boolean).map(a => ({ ...a, group: 'Do' }));
    const pages = allPages(role, user.is_super).map(i => ({ label: i.label, icon: i.icon, group: 'Go to', run: go(i.to) }));
    const found = q.trim() ? [
      ...data.clients.flatMap(b => [{ label: b.name, hint: 'Open the brand', icon: Building2, group: 'Brands', run: go(`${base}/brands/${b.id}`) }, { label: b.name, hint: 'Posted videos', icon: Videos, group: 'Brands', run: go(`${base}/posted?brand=${b.id}`) }]),
      ...data.tasks.map(t => ({ label: t.title, hint: t.client_name || t.project_title, icon: CheckSquare, group: 'Tasks', run: () => { closePanel(); setTaskId(t.id); } })),
      ...data.projects.map(p => ({ label: p.title, hint: p.client_name, icon: Briefcase, group: 'Projects', run: go(`${base}/projects`) })),
    ] : [];
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    const hit = (i) => words.every(w => `${i.label} ${i.hint || ''}`.toLowerCase().includes(w));
    const counts = {};
    return [...found, ...(q ? [...pages, ...actions] : [...actions, ...pages])].filter(hit)
      .filter(i => (counts[i.group] = (counts[i.group] || 0) + 1) <= (q ? 6 : 12));
  }, [q, data, setTaskId, role, user.is_super, base, nav, closePanel, setPanel, startFocus, toggleTheme]);

  useEffect(() => { setAt(0); }, [q]);
  useEffect(() => { list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [at]);

  const onKey = (e) => {
    if (e.key === 'Escape') closePanel();
    if (e.key === 'ArrowDown') { e.preventDefault(); setAt(i => Math.min(items.length - 1, i + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setAt(i => Math.max(0, i - 1)); }
    if (e.key === 'Enter') { e.preventDefault(); items[at]?.run(); }
  };

  return createPortal(
    <div className="cmd-back" onMouseDown={(e) => e.target === e.currentTarget && closePanel()}>
      <div className="cmd" role="dialog" aria-modal="true" aria-label="Search or jump to">
        <div className="cmd-input">
          <Search size={20}/>
          <input autoFocus value={q} onChange={e => setQ(e.target.value)} onKeyDown={onKey} placeholder="Search tasks, projects, pages…"
            role="combobox" aria-expanded="true" aria-controls="cmd-list" aria-activedescendant={`cmd-${at}`} aria-label="Search" />
          <button className="cmd-esc" onClick={closePanel}>Close</button>
        </div>
        <div className="cmd-list" id="cmd-list" role="listbox" ref={list}>
          {items.length === 0 && <div className="cmd-none">Nothing matches “{q}”.</div>}
          {items.map((i, n) => (
            <div key={`${i.group}${n}`}>
              {items[n - 1]?.group !== i.group && <div className="cmd-group">{i.group}</div>}
              <div id={`cmd-${n}`} role="option" aria-selected={n === at} className="cmd-item" onMouseMove={() => setAt(n)} onClick={i.run}>
                <i.icon size={18}/><span>{i.label}</span>{i.hint && <small>{i.hint}</small>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>, document.body);
};
