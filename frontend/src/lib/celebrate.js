import { play } from './sound';
import { practicing } from '../utils/api';

// How many were finished today on this device: the burst grows with a streak
const streak = () => { if (practicing()) return 1; const d = new Date().toDateString(); let s = {}; try { s = JSON.parse(localStorage.getItem('fm_streak')) || {}; } catch { /* first time */ } const n = s.d === d ? s.n + 1 : 1; try { localStorage.setItem('fm_streak', JSON.stringify({ d, n })); } catch { /* private mode */ } return n; };
const PAPER = ['#D8F000', '#37C5FF', '#FF6A45', '#FFFFFF', '#FF4F9A'];

// A comic burst when something is finished. It fires only on Done, and never blocks a tap.
const burst = (n, r, q) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? q : r * (.86 + (i * 37 % 10) / 36); return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d * .72).toFixed(1)}`; }).join(' ');
export const celebrate = (x = innerWidth / 2, y = innerHeight / 2) => {
  const n = streak(); play('done', n); navigator.vibrate?.([20, 30, 40]);
  window.dispatchEvent(new CustomEvent('fm:cheer'));
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const w = document.createElement('div'); w.className = 'boom'; w.setAttribute('aria-hidden', 'true');
  w.style.left = `${Math.min(innerWidth - 120, Math.max(120, x))}px`; w.style.top = `${Math.max(120, y - 20)}px`;
  w.innerHTML = `<svg viewBox="-130 -100 260 200"><polygon points="${burst(13, 128, 88)}" fill="#0B0D12"/><polygon points="${burst(13, 118, 80)}" fill="#fff"/><polygon points="${burst(13, 104, 68)}" fill="#D8F000"/><text text-anchor="middle" y="15"${n > 1 ? ' style="font-size:36px"' : ''}>${n > 1 ? `DONE ×${n}` : 'DONE'}</text></svg>`;
  document.body.append(w);
  for (let i = 0; i < 14 + Math.min(n, 6) * 3; i++) { // cut paper
    const b = document.createElement('i'), a = Math.random() * Math.PI * 2, r = 90 + Math.random() * 130; b.className = 'paper'; b.style.background = PAPER[i % 5]; w.append(b);
    b.animate([{ transform: 'translate(0,0) skewX(-14deg)' }, { transform: `translate(${Math.cos(a) * r}px,${Math.sin(a) * r * .8 - 40}px) rotate(${Math.random() * 420 - 210}deg) skewX(-14deg)`, offset: .45, easing: 'ease-in' }, { transform: `translate(${Math.cos(a) * r * 1.15}px,${Math.sin(a) * r * .8 + 150}px) rotate(${Math.random() * 700 - 350}deg) skewX(-14deg)`, opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'forwards' });
  }
  w.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(-26deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12) rotate(-9deg)', opacity: 1, offset: .22 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-7deg)', opacity: 1, offset: .72 }, { transform: 'translate(-50%,-70%) scale(.9) rotate(-4deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1)' }).onfinish = () => w.remove();
};
