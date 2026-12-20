const BASE = import.meta.env.VITE_API_URL || '/api';

export const serverAt = BASE;
export const getToken = () => localStorage.getItem('fm_token');

// Last answer for each GET, so a page you've seen appears instantly while it refreshes
const seen = new Map();
const times = new Map(), asking = new Map();
let round = 0; // goes up with every change, so an answer from before it is never reused
export const forget = () => { seen.clear(); times.clear(); asking.clear(); round++; };

// Ask again next time, but keep showing the last answer until the new one is here
export const stale = () => { times.clear(); asking.clear(); round++; };

// The super admin can switch to what everyone else sees
export const viewingAsTeam = () => { try { return sessionStorage.getItem('fm_view_as') === 'team'; } catch { return false; } };
export const viewAsTeam = (on) => { on ? sessionStorage.setItem('fm_view_as', 'team') : sessionStorage.removeItem('fm_view_as'); forget(); location.reload(); };

// Which version of the server is answering: 'ready', 'old' or 'down'
export const serverState = async () => {
  try {
    const r = await fetch(`${BASE.replace(/\/api\/?$/, '')}/health`, { cache: 'no-store' });
    return r.ok && (await r.json()).build === 'v5-studio' ? 'ready' : 'old';
  } catch { return 'down'; }
};

// While someone is practising in the tutorial, answers come from lib/practice.js. No change ever leaves the page.
let pretend = null;
export const setPractice = (answer) => { pretend = answer; forget(); };
export const practicing = () => !!pretend;
const played = async (method, path, body) => { const r = pretend(method, path, body); if (r === undefined) return method === 'GET' ? undefined : {}; await new Promise(f => setTimeout(f, method === 'GET' ? 0 : 160)); const copy = JSON.parse(JSON.stringify(r)); if (method === 'GET') seen.set(path, copy); return copy; };

const request = async (method, path, body) => {
  if (pretend) { const r = await played(method, path, body); if (r !== undefined) return r; }
  const own = !pretend;
  const token = getToken();
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(viewingAsTeam() ? { 'X-View-As': 'team' } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  };
  let res;
  try { res = await fetch(`${BASE}${path}`, opts); }
  catch { throw new Error('No connection. Check your internet and try again.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token && !path.startsWith('/auth/login')) window.dispatchEvent(new Event('fm:signed-out'));
    const err = new Error(data.error || 'Something went wrong. Please try again.');
    err.status = res.status;
    throw err;
  }
  if (method === 'GET' && own === !pretend) seen.set(path, data);
  return data;
};

// Lists loaded moments ago are reused, so moving between pages is instant. Any change made here
// starts afresh, and things that must be live (chats, alerts, sign-in) always ask the server.
const LIVE = /^\/(messages|teamchat|notifications|auth|orion|activity|private|music|board\/pulse)/, FRESH = 45000;
const get = (path) => {
  if (pretend || LIVE.test(path)) return request('GET', path);
  if (times.get(path) > Date.now() - FRESH && seen.has(path)) return Promise.resolve(seen.get(path));
  if (asking.has(path)) return asking.get(path);
  const mine = round;
  const p = request('GET', path).then(d => { if (mine === round) times.set(path, Date.now()); return d; }).finally(() => { if (asking.get(path) === p) asking.delete(path); });
  asking.set(path, p);
  return p;
};
const change = (method) => async (path, body) => {
  const settle = () => { times.clear(); asking.clear(); round++; };
  settle();
  try { return await request(method, path, body); } finally { settle(); }
};
export const warm = (paths) => paths.reduce((p, x) => p.then(() => get(x)).catch(() => {}), Promise.resolve());

export const api = {
  peek: (path) => seen.get(path),
  get,
  post: change('POST'),
  put: change('PUT'),
  delete: change('DELETE'),
};
