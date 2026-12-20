// Small sounds, made on the spot so there is nothing to download. Off with one switch, and quiet by design.
let ctx, out;
const read = () => { try { return localStorage.getItem('fm_sound') !== 'off'; } catch { return true; } };
let on = read();
export const soundOn = () => on;
export const setSound = (v) => { on = v; try { localStorage.setItem('fm_sound', v ? 'on' : 'off'); } catch { /* private mode */ } if (v) play('stage', 2); };
// Browsers only allow sound after the first touch
const wake = () => { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; ctx = new C(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); } if (ctx.state === 'suspended') ctx.resume(); };

const tone = (f, at, len, vol, type = 'triangle', to) => {
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  o.connect(g).connect(out); o.start(t); o.stop(t + len + .02);
};
let hiss;
const air = (at, len, vol, from, to) => {
  if (!hiss) { hiss = ctx.createBuffer(1, ctx.sampleRate * .6, ctx.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + at;
  s.buffer = hiss; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + len * .35); g.gain.exponentialRampToValueAtTime(.0001, t + len);
  s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + len);
};
const SOUNDS = {
  tap: () => tone(620, 0, .05, .05, 'triangle', 820),
  open: () => { tone(330, 0, .08, .08, 'square', 500); air(0, .12, .05, 900, 2600); },
  close: () => tone(480, 0, .08, .06, 'square', 300),
  whoosh: () => { air(0, .38, .22, 380, 3400); tone(150, .02, .26, .1, 'sawtooth', 420); },
  stage: (n = 0) => { tone([392, 494, 587, 784][n] || 494, 0, .12, .13); tone(([392, 494, 587, 784][n] || 494) * 1.5, .06, .16, .09); },
  done: (n = 1) => { air(0, .05, .3, 2400, 1200); [523, 659, 784, 1047].forEach((f, i) => tone(f * (1 + Math.min(n - 1, 4) * .06), .05 + i * .065, .22, .13)); },
  drop: () => { tone(260, 0, .07, .12, 'square', 170); air(0, .06, .12, 1400, 700); },
  cash: () => { air(0, .05, .28, 5200, 3200); [988, 1319, 1568, 1976, 2637].forEach((f, i) => tone(f, .04 + i * .075, .34, .11, 'sine')); for (let i = 0; i < 7; i++) tone(2400 + (i * 613 % 1300), .42 + i * .06, .09, .05, 'triangle'); },
  notify: () => { tone(880, 0, .25, .14, 'sine'); tone(1319, .11, .4, .12, 'sine'); },
  jump: () => { tone(330, 0, .16, .12, 'square', 880); tone(660, .12, .12, .1, 'triangle', 1320); },
  swing: () => { air(0, .2, .34, 900, 6200); tone(900, .02, .12, .05, 'sawtooth', 260); },
  hit: (n = 0) => { air(0, .09, .45, 700, 180); tone(150 - n * 8, 0, .16, .3, 'square', 46); tone(1800 + n * 130, 0, .05, .08, 'square', 900); },
  slam: () => { air(0, .5, .5, 2600, 90); tone(96, 0, .5, .4, 'sawtooth', 32); tone(2200, 0, .6, .07, 'sine', 2180); },
  win: () => { [[523, 0], [523, .11], [523, .22], [698, .33], [880, .52], [784, .7], [1047, .84]].forEach(([f, at], i) => { tone(f, at, i > 3 ? .42 : .12, .15, 'square'); tone(f * 1.5, at, i > 3 ? .42 : .12, .07, 'triangle'); tone(f / 2, at, .2, .12, 'sawtooth'); }); air(.84, .5, .16, 3000, 7000); },
  oops: () => { tone(196, 0, .14, .1, 'square', 160); tone(147, .1, .18, .1, 'square', 120); },
};
export const play = (name, n) => { if (!on) return; try { wake(); if (ctx) SOUNDS[name](n); } catch { /* sound is never worth an error */ } };

if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => on && wake(), { passive: true });
  document.addEventListener('click', (e) => {
    const el = e.target.closest?.('button, a, label'); if (!el || el.disabled || el.closest('[data-quiet]')) return;
    if (el.hasAttribute('aria-expanded')) play(el.getAttribute('aria-expanded') === 'true' ? 'close' : 'open'); else play('tap');
  }, true);
}
