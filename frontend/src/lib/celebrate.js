import { play } from './sound';
import { practicing } from '../utils/api';
import { myHero } from './faces';
import { PAINT, heroSvg } from './hero';

// How many were finished today on this device: the burst grows with a streak
const streak = () => { if (practicing()) return 1; const d = new Date().toDateString(); let s = {}; try { s = JSON.parse(localStorage.getItem('fm_streak')) || {}; } catch { /* first time */ } const n = s.d === d ? s.n + 1 : 1; try { localStorage.setItem('fm_streak', JSON.stringify({ d, n })); } catch { /* private mode */ } return n; };
const CONFETTI = ['#D8F000', '#37C5FF', '#FF6A45', '#FFFFFF', '#FF4F9A'], WORDS = ['DONE', 'NICE', 'YES', 'CLEAN', 'DONE'];
const burst = (n, r, q) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? q : r * (.86 + (i * 37 % 10) / 36); return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d * .72).toFixed(1)}`; }).join(' ');
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const OUT = 'cubic-bezier(.16,1,.3,1)', POP = 'cubic-bezier(.2,1.5,.4,1)';

// Five ways for your character to enjoy it, one after the other
const MOVES = [
  ['cheer', [{ transform: 'translateY(70px) scale(.4)', easing: OUT }, { transform: 'translateY(-64px) scale(1.06,1.1)', offset: .26, easing: 'ease-in' }, { transform: 'translateY(6px) scale(1.12,.88)', offset: .46, easing: OUT }, { transform: 'translateY(-34px) scale(1)', offset: .6, easing: 'ease-in' }, { transform: 'none', offset: .74 }, { transform: 'none' }]],
  ['both', [{ transform: 'translateY(60px) rotate(-200deg) scale(.3)', easing: OUT }, { transform: 'translateY(-70px) rotate(180deg) scale(1)', offset: .34, easing: 'ease-in' }, { transform: 'translateY(0) rotate(360deg) scale(1.1,.9)', offset: .54, easing: POP }, { transform: 'rotate(360deg)', offset: .68 }, { transform: 'rotate(360deg)' }]],
  ['strike', [{ transform: 'translateX(-260px) skewX(-18deg)', easing: OUT }, { transform: 'translateX(26px) skewX(-6deg)', offset: .2 }, { transform: 'none', offset: .34 }, { transform: 'none' }], 'cheer'],
  ['cheer', [{ transform: 'scale(3) rotate(14deg)', easing: OUT }, { transform: 'scale(.92) rotate(-4deg)', offset: .18, easing: POP }, { transform: 'scale(1)', offset: .32 }, { transform: 'translateY(-26px)', offset: .48 }, { transform: 'none', offset: .62 }, { transform: 'none' }]],
  ['both', [{ transform: 'translateY(160px)', easing: POP }, { transform: 'translateY(0)', offset: .24 }, { transform: 'rotate(-9deg)', offset: .38 }, { transform: 'rotate(9deg)', offset: .52 }, { transform: 'rotate(-6deg)', offset: .66 }, { transform: 'none', offset: .78 }, { transform: 'none' }]],
];
let turn = Math.floor(Math.random() * 5);

// When something is finished, your character shows up and cheers. It fires only on Done, and never blocks a tap.
export const celebrate = (x = innerWidth / 2, y = innerHeight / 2) => {
  const n = streak(), k = turn++ % MOVES.length, [pose, frames, after] = MOVES[k], me = myHero(), still = calm(); play('done', n); if (!still) play(pose === 'strike' ? 'swing' : 'jump'); navigator.vibrate?.([20, 30, 40]);
  window.dispatchEvent(new CustomEvent('fm:cheer'));
  document.querySelectorAll('.boom').forEach(b => b.remove());
  const w = document.createElement('div'); w.className = 'boom'; w.setAttribute('aria-hidden', 'true');
  w.style.left = `${Math.min(innerWidth - 150, Math.max(150, x))}px`; w.style.top = `${Math.min(innerHeight - 150, Math.max(230, y - 20))}px`;
  const word = n > 1 ? `${WORDS[k]} ×${n}` : WORDS[k];
  w.innerHTML = `<svg class="boom-star" viewBox="-130 -100 260 200"><polygon points="${burst(13, 128, 88)}" fill="#0B0D12"/><polygon points="${burst(13, 118, 80)}" fill="#fff"/><polygon points="${burst(13, 104, 68)}" fill="${PAINT[me.color]}"/></svg><div class="boom-hero">${heroSvg(me, { pose })}</div><b class="boom-word">${word}</b>`;
  document.body.append(w); const T = 1650;
  if (still) return void setTimeout(() => w.remove(), 1400);
  const hero = w.querySelector('.boom-hero'), say = w.querySelector('.boom-word');
  hero.animate(frames, { duration: T, fill: 'both' }); if (after) setTimeout(() => { hero.innerHTML = heroSvg(me, { pose: after }); }, 620);
  say.animate([{ transform: 'translateX(-50%) skewX(-10deg) scale(0)' }, { transform: 'translateX(-50%) skewX(-10deg) scale(0)', offset: .16, easing: POP }, { transform: 'translateX(-50%) skewX(-10deg) rotate(-5deg) scale(1)', offset: .3 }, { transform: 'translateX(-50%) skewX(-10deg) rotate(-5deg) scale(1)' }], { duration: T, fill: 'both' });
  w.querySelector('.boom-star').animate([{ transform: 'scale(.2) rotate(-30deg)' }, { transform: 'scale(1.1) rotate(-8deg)', offset: .16 }, { transform: 'scale(1) rotate(4deg)' }], { duration: T, easing: OUT, fill: 'both' });
  for (let i = 0; i < 16 + Math.min(n, 6) * 3; i++) { // cut paper
    const b = document.createElement('i'), a = Math.random() * Math.PI * 2, r = 110 + Math.random() * 140; b.className = 'paper'; b.style.background = CONFETTI[i % 5]; w.append(b);
    b.animate([{ transform: 'translate(0,0) skewX(-14deg)' }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r * .8 - 40}px) rotate(${Math.random() * 420 - 210}deg) skewX(-14deg)`, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * r * 1.15}px,${Math.sin(a) * r * .8 + 150}px) rotate(${Math.random() * 700 - 350}deg) skewX(-14deg)`, opacity: 0 }], { duration: 1100, easing: OUT, fill: 'forwards' });
  }
  w.animate([{ opacity: 1 }, { opacity: 1, offset: .86 }, { opacity: 0 }], { duration: T, fill: 'forwards' }).onfinish = () => w.remove();
};
