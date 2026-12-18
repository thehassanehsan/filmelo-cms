import { flushSync } from 'react-dom';

// Page transitions, from the studio's own transitions guide:
//   swipe  a colour panel crosses the frame, next scene behind it   (places side by side)
//   mask   the next scene opens inside a hole that grows            (stepping into a map)
//   morph  one object stays alive and becomes part of the next page (a brand you tapped)
//   zoom   a quiet push-in                                          (everything else)
// Browsers without view transitions simply change page.
const ORDER = ['', 'tasks', 'planner', 'projects', 'clients', 'deliverables', 'dailyreports', 'reports', 'messages'];
const place = (path) => ORDER.indexOf(path.split('/')[2] || '');
export const canMorph = typeof document !== 'undefined' && 'startViewTransition' in document;
let last = null;

export const travel = (go, { from, to, link, event }) => {
  if (!canMorph || matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
  const root = document.documentElement;
  const a = place(from), b = place(to);
  const morph = link?.closest('[data-morph-root]')?.querySelector('[data-morph]') || null;
  let kind = link?.dataset.vt || (morph ? 'morph' : a >= 0 && b >= 0 ? 'swipe' : 'zoom');
  // Guide: never the same transition twice in a row. Swipes change direction instead.
  if (kind === 'zoom' && last === 'zoom') kind = 'mask';
  last = kind;
  root.dataset.vt = kind;
  root.dataset.dir = b >= a ? 'next' : 'back';
  root.style.setProperty('--x', `${event?.clientX || innerWidth / 2}px`);
  root.style.setProperty('--y', `${event?.clientY || innerHeight / 2}px`);
  if (morph) morph.style.viewTransitionName = 'morph';
  const t = document.startViewTransition(() => { if (morph) morph.style.viewTransitionName = ''; flushSync(go); });
  t.finished.finally(() => { delete root.dataset.vt; });
  t.ready.catch(() => {});
};
