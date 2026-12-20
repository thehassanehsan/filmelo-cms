import { api } from '../utils/api';
import { heroFor } from './hero';
import { useSyncExternalStore } from 'react';

// Everyone's character, loaded once. Where a list only carries initials, they find the right face as long as nobody shares them.
let people = {}, byInitials = {}, me = null, n = 0; const ears = new Set();
const tell = () => { n++; ears.forEach(f => f()); };
const fill = (list) => { people = {}; byInitials = {}; for (const p of list) { const a = heroFor(p.id, p.avatar); people[p.id] = a; byInitials[p.initials] = p.initials in byInitials ? null : a; } tell(); };
export const loadFaces = (user) => { me = user?.id || null; if (!user) { people = {}; byInitials = {}; return tell(); } people[me] = heroFor(me, user.avatar); tell(); return api.get('/users/faces').then(fill).catch(() => {}); };
export const myHero = () => people[me] || heroFor(me || 'filmelo');
export const heroOf = (id) => people[id] || null;
export const setMine = (a, initials) => { people[me] = a; if (byInitials[initials]) byInitials[initials] = a; tell(); };
export const useFaces = () => { useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f); }, () => n); return (id, initials) => (id ? people[id] : byInitials[initials]) || null; };
