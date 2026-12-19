import { useSyncExternalStore } from 'react';
import { useAuth } from '../context/AuthContext';

// Two ways to see Filmelo: 'feed' (like a social app) and 'classic'. Each device remembers its own.
// Until someone chooses, only the super admin sees the feed, so the team isn't surprised by a trial.
const KEY = 'fm_style', read = () => { try { return localStorage.getItem(KEY); } catch { return null; } };
const sub = (f) => { addEventListener('fm:style', f); return () => removeEventListener('fm:style', f); };
export const setStyle = (v) => { try { localStorage.setItem(KEY, v); } catch { /* private mode */ } dispatchEvent(new Event('fm:style')); };
export const useFeed = () => { const { user } = useAuth(), v = useSyncExternalStore(sub, read); return !!user && user.role !== 'client' && (v ? v === 'feed' : !!user.is_super); };
