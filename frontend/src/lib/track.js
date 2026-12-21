import { getToken, practicing, serverAt } from '../utils/api';

// Notes where someone goes in Filmelo, so an admin can see it later: when they opened it, the pages, and the buttons pressed.
// Never what they type. Sent in small batches.
let queue = [], visit = null, since = 0, timer = null, on = false;
const page = (path) => path.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/gi, ':id');
const name = () => document.title.replace(/\s*·\s*Filmelo$/, '').trim();
const push = (e) => { if (!on || practicing()) return; queue.push({ ...e, at: Date.now(), visit }); if (queue.length > 40) send(); else if (!timer) timer = setTimeout(send, 8000); };
const send = (closing) => { clearTimeout(timer); timer = null; const t = getToken(); if (!queue.length || !t) return; const events = queue; queue = [];
  fetch(`${serverAt}/trail`, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${t}` }, body: JSON.stringify({ events }) }).catch(() => { if (!closing) queue = events.concat(queue).slice(-200); }); };
// A new visit after half an hour away
const fresh = () => { let last = 0; try { last = Number(localStorage.getItem('fm_seen')) || 0; } catch { /* private mode */ } if (!visit || Date.now() - last > 18e5) { visit = Math.random().toString(36).slice(2, 10); since = Date.now(); push({ kind: 'visit', path: page(location.pathname), label: navigator.standalone || matchMedia('(display-mode: standalone)').matches ? 'app' : /Mobi/.test(navigator.userAgent) ? 'phone' : 'computer' }); } try { localStorage.setItem('fm_seen', String(Date.now())); } catch { /* private mode */ } };
const leave = () => { if (visit && since) push({ kind: 'leave', path: page(location.pathname), secs: Math.round((Date.now() - since) / 1000) }); send(true); since = 0; };

export const startTrail = () => { if (on) return; on = true; fresh();
  document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else { fresh(); if (!since) since = Date.now(); } });
  window.addEventListener('pagehide', leave);
  document.addEventListener('click', (e) => { const el = e.target.closest?.('button, a, [role="button"], [role="tab"], [role="switch"], summary'); if (!el || el.closest('[data-quiet-trail]')) return;
    const label = (el.getAttribute('aria-label') || el.textContent || el.title || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (label) push({ kind: 'tap', path: page(location.pathname), label }); }, { capture: true, passive: true });
};
export const stopTrail = () => { send(true); on = false; visit = null; };
// Called after each page change, once the page has its name
export const sawPage = (path, label) => setTimeout(() => { fresh(); push({ kind: 'page', path: page(path), label: label || name() }); }, 400);
