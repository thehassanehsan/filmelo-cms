const BASE = import.meta.env.VITE_API_URL || '/api';

const getToken = () => localStorage.getItem('fm_token');

// Last answer for each GET, so a page you've seen appears instantly while it refreshes
const seen = new Map();
export const forget = () => seen.clear();

const request = async (method, path, body) => {
  const token = getToken();
  const opts = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    ...(body ? { body: JSON.stringify(body) } : {})
  };
  const res = await fetch(`${BASE}${path}`, opts);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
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
