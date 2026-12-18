import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { toast } from '../components/ui';

// Several GETs at once. Shows the last known answer straight away, then refreshes it.
export const useGet = (paths) => {
  const key = paths.join('|');
  const [data, setData] = useState(() => { const c = paths.map(api.peek); return c.every(x => x !== undefined) ? c : null; });
  useEffect(() => {
    let on = true;
    Promise.all(key.split('|').map(p => api.get(p))).then(d => on && setData(d)).catch(e => on && toast.error(e.message));
    return () => { on = false; };
  }, [key]);
  return data;
};
