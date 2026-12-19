import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { SCENES, sceneUrl } from '../lib/scenes';
import { play } from '../lib/sound';
import { toast } from '../components/ui';

const Ctx = createContext(null);
export const useWorkspace = () => useContext(Ctx);

const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

export const WorkspaceProvider = ({ children }) => {
  const [sceneId, setSceneId] = useState(() => read('fm_scene', 'pier'));
  const [taskId, setTaskId] = useState(null); // the task open on top of any page
  const [give, setGive] = useState(null); // work being handed to someone: { list } or { card }
  const [panel, setPanel] = useState(null); // 'command' | 'create' | 'menu' | 'scenes'
  const [focus, setFocus] = useState(() => read('fm_focus', null));
  const [focusOpen, setFocusOpen] = useState(false);
  const [now, setNow] = useState(Date.now());

  const scene = SCENES.find(s => s.id === sceneId) || SCENES[0];
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty('--scene', `url(${sceneUrl(scene.id)})`);
    root.setProperty('--scene-m', `url(${sceneUrl(scene.id, '-m')})`);
    root.setProperty('--scene-color', scene.color);
    root.setProperty('--scene-tint', scene.tint);
    write('fm_scene', scene.id);
  }, [scene]);

  // Focus timer. The end time is stored, so it survives a reload.
  useEffect(() => { write('fm_focus', focus); }, [focus]);
  const running = !!focus && !focus.left;
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [running]);
  const left = !focus ? 0 : focus.left ?? Math.max(0, focus.endsAt - now);
  const finished = useRef(false);
  useEffect(() => {
    if (running && focus.endsAt <= now && !finished.current) {
      finished.current = true;
      toast.success('Focus session complete. Take a short break.'); play('done');
      setFocus(null); setFocusOpen(false);
    }
  }, [now, running, focus]);

  const startFocus = useCallback((task, minutes = 25) => {
    finished.current = false;
    const total = minutes * 60000;
    setNow(Date.now());
    setFocus({ id: task?.id || null, title: task?.title || 'Deep work', total, endsAt: Date.now() + total });
    setFocusOpen(true);
  }, []);
  const pauseFocus = useCallback(() => setFocus(f => f && (f.left
    ? { ...f, endsAt: Date.now() + f.left, left: undefined }
    : { ...f, left: Math.max(1000, f.endsAt - Date.now()) })), []);
  const endFocus = useCallback(() => { setFocus(null); setFocusOpen(false); }, []);
  const closePanel = useCallback(() => setPanel(null), []);

  const value = useMemo(() => ({
    scene, setSceneId, taskId, setTaskId, give, setGive, panel, setPanel, closePanel,
    focus, focusLeft: left, focusOpen, setFocusOpen, startFocus, pauseFocus, endFocus,
  }), [scene, taskId, give, panel, closePanel, focus, left, focusOpen, startFocus, pauseFocus, endFocus]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const clock = (ms) => { const s = Math.ceil(ms / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
