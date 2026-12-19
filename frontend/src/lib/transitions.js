import { play } from './sound';

// Changing world is an event: three slanted sheets of colour swipe across, and the new page is
// already there when they leave. Everything else changes at once, because waiting is worse than plain.
const COLOR = { work: '#D8F000', team: '#37C5FF', admin: '#FF6A45' };
let busy = false;
export const travel = (go, { world, was } = {}) => {
  if (busy || !COLOR[world] || world === was || matchMedia('(prefers-reduced-motion: reduce)').matches) { go(); return; }
  busy = true; play('whoosh');
  const w = document.createElement('div'); w.className = 'wipe'; w.setAttribute('aria-hidden', 'true');
  ['#0B0D12', '#FFFFFF', COLOR[world]].forEach(c => { const i = document.createElement('i'); i.style.background = c; w.append(i); });
  document.body.append(w);
  const run = [...w.children].map((i, n) => i.animate([{ transform: 'translateX(-135%) skewX(-14deg)' }, { transform: 'translateX(0) skewX(-14deg)', offset: .46 }, { transform: 'translateX(0) skewX(-14deg)', offset: .54 }, { transform: 'translateX(135%) skewX(-14deg)' }], { duration: 480, delay: n * 34, easing: 'cubic-bezier(.6,0,.25,1)', fill: 'both' }));
  setTimeout(go, 285);
  run[2].finished.catch(() => {}).finally(() => { w.remove(); busy = false; });
};
