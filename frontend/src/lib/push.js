import { api } from '../utils/api';

// Phone notifications on this device
const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);
export const isInstalled = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const can = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const wanted = () => { try { return localStorage.getItem('fm_push') === 'on'; } catch { return false; } };
const want = (v) => { try { localStorage.setItem('fm_push', v ? 'on' : 'off'); } catch { /* private mode */ } };

// on, off, blocked (in the phone's settings), install (iPhone needs the Home Screen icon first), none
export const pushState = () => !can() ? (isApple() && !isInstalled() ? 'install' : 'none') : Notification.permission === 'denied' ? 'blocked' : Notification.permission === 'granted' && wanted() ? 'on' : 'off';

const subscribe = async (hello) => {
  const reg = await navigator.serviceWorker.ready, { key } = await api.get('/push/key');
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with another key can't be used any more
  if (sub && sub.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(sub.options.applicationServerKey))) !== btoa(String.fromCharCode(...bytes(key)))) { await sub.unsubscribe(); sub = null; }
  sub ||= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) });
  await api.post('/push', { ...sub.toJSON(), hello });
};
export const turnOn = async () => {
  if (await Notification.requestPermission() !== 'granted') return pushState();
  await subscribe(true); want(true); return 'on';
};
export const turnOff = async () => {
  want(false);
  const sub = await (await navigator.serviceWorker.getRegistration())?.pushManager?.getSubscription();
  if (sub) { await api.post('/push/off', { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe().catch(() => {}); }
  return 'off';
};
// Each time the app opens, make sure this device still belongs to whoever is signed in
export const keepOn = () => { if (pushState() === 'on') subscribe().catch(() => {}); };
// Signing out: this phone stops getting the last person's news
export const leaveDevice = () => { if (can() && wanted()) navigator.serviceWorker.getRegistration().then(r => r?.pushManager.getSubscription()).then(s => s?.unsubscribe()).catch(() => {}); };
