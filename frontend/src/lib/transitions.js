import { flushSync } from 'react-dom';

// Page transitions, from the studio's own transitions guide:
//   mask   the next scene opens inside a hole that grows            (stepping into a map)
//   morph  one object stays alive and becomes part of the next page (a brand you tapped)
//   zoom   a fifth of a second, barely there                        (everything else)
// Browsers without view transitions simply change page.
export const canMorph = typeof document !== 'undefined' && 'startViewTransition' in document;

export const travel = (go, { link, event }) => {
  // Phones change page at once: a quick fade beats any effect that can drop a frame
  if (!canMorph || matchMedia('(max-width: 768px)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
  const root = document.documentElement;
  const morph = link?.closest('[data-morph-root]')?.querySelector('[data-morph]') || null;
  const kind = link?.dataset.vt || (morph ? 'morph' : 'zoom');
  root.dataset.vt = kind;
  root.style.setProperty('--x', `${event?.clientX || innerWidth / 2}px`);
  root.style.setProperty('--y', `${event?.clientY || innerHeight / 2}px`);
  if (morph) morph.style.viewTransitionName = 'morph';
  const t = document.startViewTransition(() => { if (morph) morph.style.viewTransitionName = ''; flushSync(go); });
  t.finished.finally(() => { delete root.dataset.vt; });
  t.ready.catch(() => {});
};
