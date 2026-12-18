const BASE = import.meta.env.VITE_API_URL || '/api';

const getToken = () => localStorage.getItem('fm_token');

// Last answer for each GET, so a page you've seen appears instantly while it refreshes
const seen = new Map();
export const forget = () => seen.clear();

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

const request = async (method, path, body) => {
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
  if (method === 'GET') seen.set(path, data);
  return data;
};

export const api = {
  peek: (path) => seen.get(path),
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};
