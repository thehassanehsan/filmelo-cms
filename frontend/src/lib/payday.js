import { play } from './sound';
import { fmtCurrency } from '../components/ui';
import { practicing } from '../utils/api';
import { maybeWon, wonWhileAway } from './battle';

const INK = '#0B0D12';
const coin = `<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17" fill="#FFC400" stroke="${INK}" stroke-width="4"/><path d="M14 27l8-14h5l-8 14z" fill="#fff"/></svg>`;
const day = () => new Date().toDateString();
const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

// The moment work turns into money: the amount lands, counts up, and coins fly
export const payday = (amount, { who, note, total = !who } = {}) => {
  const sum = Number(amount); if (!(sum > 0)) return;
  const today = read('fm_paid_day'), so = total ? (today?.d === day() ? today.n : 0) + sum : 0;
  if (total && !practicing()) write('fm_paid_day', { d: day(), n: so });
  play('cash'); navigator.vibrate?.([30, 40, 30, 40, 90]);
  document.querySelector('.payday')?.remove();
  const w = document.createElement('div'); w.className = 'payday'; w.setAttribute('role', 'status');
  const b = document.createElement('b'), s = document.createElement('small'), band = document.createElement('div'); band.className = 'payday-band';
  s.textContent = note || (who ? `for ${who}` : so > sum ? `You’ve made ${fmtCurrency(so)} today` : 'Added to your pay');
  band.append(b, s); w.append(band); document.body.append(w);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, t0 = performance.now();
  const count = (t) => { const p = calm ? 1 : Math.min(1, Math.max(0, (t - t0 - 120) / 620)), n = sum * (1 - (1 - p) ** 3); b.textContent = `+${fmtCurrency(p === 1 ? sum : Math.round(n))}`; if (p < 1) requestAnimationFrame(count); };
  count(t0);
  if (!calm) for (let i = 0; i < 22; i++) {
    const c = document.createElement('i'), a = -Math.PI / 2 + (Math.random() - .5) * 2.5, r = 180 + Math.random() * 240, x = Math.cos(a) * r, y = Math.sin(a) * r; c.innerHTML = coin; w.append(c);
    c.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: 1 }, { transform: `translate(calc(-50% + ${x}px),calc(-50% + ${y}px)) scale(${.7 + Math.random() * .6}) rotateY(${400 + Math.random() * 500}deg)`, opacity: 1, offset: .42, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: `translate(calc(-50% + ${x * 1.35}px),calc(-50% + ${y + 620}px)) scale(.8) rotateY(1400deg)`, opacity: 1 }], { duration: 1250 + Math.random() * 450, delay: 60 + i * 14, easing: 'cubic-bezier(.1,.8,.3,1)', fill: 'both' });
  }
  band.animate(calm ? [{ opacity: 0 }, { opacity: 1, offset: .1 }, { opacity: 1, offset: .9 }, { opacity: 0 }] : [{ transform: 'translateX(-150vw) skewX(-12deg)', easing: 'cubic-bezier(.1,.9,.2,1)' }, { transform: 'translateX(0) skewX(-12deg)', offset: .13, easing: 'linear' }, { transform: 'translateX(1.5vw) skewX(-12deg)', offset: .84, easing: 'cubic-bezier(.7,0,1,.5)' }, { transform: 'translateX(150vw) skewX(-12deg)' }], { duration: 2300, fill: 'forwards' }).onfinish = () => w.remove();
};

// Called when a task has just been saved as finished
const KEY = (id) => `fm_paid_${id}`;
export const finished = (t, me) => {
  maybeWon(t, Number(t?.earned) > 0 ? 2900 : 1500); // the last one of a project is a bigger moment
  if (t?.status !== 'done' || !(Number(t.earned) > 0)) return;
  const own = t.assigned_to === me.id;
  if (own && !practicing()) { const seen = read(KEY(me.id)); if (seen) write(KEY(me.id), [...new Set([...seen, t.id])].slice(-600)); }
  setTimeout(() => payday(t.earned, { who: own ? null : t.assignee_name?.split(' ')[0] || 'them' }), 650); // after the DONE burst
};
// Work that was approved while this person was away pays out when they come back
export const whileAway = (tasks, me) => {
  if (practicing()) return;
  const paid = tasks.filter(t => t.status === 'done' && t.assigned_to === me.id && Number(t.earned) > 0), seen = read(KEY(me.id));
  write(KEY(me.id), paid.map(t => t.id).slice(-600));
  const fresh = seen ? paid.filter(t => !seen.includes(t.id)) : [];
  wonWhileAway(tasks, me, fresh.length ? 3800 : 1600); // the pay first, then the win
  if (fresh.length) setTimeout(() => payday(fresh.reduce((n, t) => n + Number(t.earned), 0), { note: fresh.length === 1 ? `${fresh[0].title} was approved` : `${fresh.length} tasks were approved` }), 900);
};
