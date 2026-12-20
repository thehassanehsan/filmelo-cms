import { play } from './sound';
import { calm } from './celebrate';
import { heroOf, myHero } from './faces';
import { PAINT, heroSvg } from './hero';
import { api, practicing } from '../utils/api';

// A whole project is finished: your character takes on the challenge and wins. A tap skips ahead; the win screen waits for you.
const INK = '#0B0D12', OUT = 'cubic-bezier(.16,1,.3,1)';
const esc = (s) => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const run = (el, frames, ms, o = {}) => el.animate(frames, { duration: ms, fill: 'both', easing: OUT, ...o });
// The Deadline: a horned alarm clock made of everything that had to be done
const FOE = (dark, main) => `<svg viewBox="0 0 300 320" overflow="visible"><g stroke="${INK}" stroke-width="8" stroke-linejoin="round"><path d="M84 70Q34 46 30-12q44 16 72 56zM216 70q50-24 54-82-44 16-72 56z" fill="#fff"/><path d="M40 214l-34 62 46-14 10 46 34-50zM260 214l34 62-46-14-10 46-34-50z" fill="${dark}"/><path d="M28 150l-40-26 8 52-26 22 60 8zM272 150l40-26-8 52 26 22-60 8z" fill="${dark}"/><circle cx="150" cy="160" r="122" fill="${main}"/><circle cx="150" cy="160" r="92" fill="#F4F1FF"/></g><g stroke="${INK}" stroke-width="8" stroke-linecap="round"><path d="M150 78v12M232 160h-12M68 160h12M208 102l-8 8M92 102l8 8"/><path d="M94 122l42 18M206 122l-42 18" stroke-width="13"/></g><circle cx="118" cy="150" r="11" fill="#E5301C" stroke="${INK}" stroke-width="6"/><circle cx="182" cy="150" r="11" fill="#E5301C" stroke="${INK}" stroke-width="6"/><path d="M92 186h116q-4 50-58 50t-58-50z" fill="${INK}"/><path d="M98 188l12 18 12-18 14 18 14-18 14 18 14-18 12 18 12-18z" fill="#fff"/></svg>`;
// Each weapon lands its own way
const MARK = [
  (p) => `<path d="M-320 130L320-150 330-128-310 156z" fill="#fff"/><path d="M-320 150L330-126 322-116-300 168z" fill="${p}"/>`,
  (p) => Array.from({ length: 7 }, (_, i) => `<path d="M-340 ${(i - 3) * 34 - 6}L${120 + (3 - Math.abs(i - 3)) * 60} ${(i - 3) * 9}-340 ${(i - 3) * 34 + 10}z" fill="${i % 2 ? '#fff' : p}"/>`).join(''),
  (p) => `<path d="M-280 40q90-190 230-110 60-110 190-30 110 60 90 130-80-40-120 30-90 90-190 10-90 70-200-30z" fill="${p}"/><g fill="${p}"><circle cx="-210" cy="-110" r="22"/><circle cx="230" cy="-120" r="30"/><circle cx="180" cy="130" r="18"/><circle cx="-120" cy="140" r="26"/></g><path d="M-200 30q90-130 200-70" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round"/>`,
  (p) => [0, 1, 2, 3].map(i => `<path d="M-260 ${90 - i * 62}q240-110 500 ${-30 + i * 20}" fill="none" stroke="${i % 2 ? '#fff' : p}" stroke-width="${22 - i * 3}" stroke-linecap="round"/>`).join('')];

let busy = false;
export const battle = ({ title = 'This month', tasks = [], team = [] } = {}) => new Promise(done => {
  if (busy) return done(); busy = true;
  const me = myHero(), p = PAINT[me.color], still = calm(), hits = tasks.slice(0, 5), timers = [], w = document.createElement('div'), count = tasks.length;
  const mates = team.filter(Boolean).map(id => heroOf(id)).filter(a => a && a !== me).slice(0, 4);
  const foeLook = FOE(...([5, 6, 7].includes(me.color) ? ['#7A1020', '#C4232F'] : ['#3B1C78', '#5B2BC4'])); w.className = 'battle'; w.style.setProperty('--p', p); w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', `${title} is finished`); w.tabIndex = -1;
  w.innerHTML = `<div class="bt-bg"></div><div class="bt-rays"></div><div class="bt-foe"><div class="bt-half a">${foeLook}</div><div class="bt-half b">${foeLook}</div></div><div class="bt-hero">${heroSvg(me, { pose: 'ready' })}</div><div class="bt-hits"></div><svg class="bt-mark" viewBox="-330 -200 660 400" overflow="visible"></svg>
    <div class="bt-eyes"><div>${heroSvg(me, { pose: 'ready' })}</div></div><div class="bt-name"><small>The challenge</small><b>${esc(title)}</b></div><div class="bt-flash"></div>
    <div class="bt-win"><div class="bt-team">${mates.map(a => `<div>${heroSvg(a, { pose: 'both' })}</div>`).join('')}</div><div class="bt-me">${heroSvg(me, { pose: 'win' })}</div><div class="bt-say"><small>${esc(title)}</small><b>We won!</b>${count ? `<em>${count} ${count === 1 ? 'task' : 'tasks'} finished</em>` : ''}<button type="button" class="btn btn-primary btn-lg">Keep going</button></div></div>`;
  document.body.append(w); const $ = (s) => w.querySelector(s), at = (ms, f) => timers.push(setTimeout(() => w.isConnected && f(), ms)), back = document.activeElement; w.focus({ preventScroll: true }); document.body.style.overflow = 'hidden';
  let won = false;
  const close = () => { timers.forEach(clearTimeout); document.removeEventListener('keydown', key, true); document.body.style.overflow = ''; busy = false; const end = () => { w.remove(); back?.focus?.({ preventScroll: true }); done(); }; still ? end() : run(w, [{ clipPath: 'polygon(0 0,130% 0,100% 100%,0 100%)' }, { clipPath: 'polygon(130% 0,130% 0,100% 100%,100% 100%)' }], 360, { easing: 'cubic-bezier(.7,0,.9,.4)' }).onfinish = end; };
  const win = () => {
    if (won) return; won = true; timers.forEach(clearTimeout); timers.length = 0; w.classList.add('bt-won'); play('win'); navigator.vibrate?.([40, 40, 40, 40, 160]);
    $('.bt-say button').focus({ preventScroll: true });
    if (still) return;
    run($('.bt-flash'), [{ opacity: 1 }, { opacity: 0 }], 420);
    run($('.bt-me'), [{ transform: 'translateY(90vh) scale(.6)' }, { transform: 'translateY(-16vh) scale(1.05,1.12)', offset: .3, easing: 'ease-in' }, { transform: 'translateY(2vh) scale(1.14,.86)', offset: .52 }, { transform: 'translateY(-7vh)', offset: .68, easing: 'ease-in' }, { transform: 'none' }], 1300);
    w.querySelectorAll('.bt-team > div').forEach((d, i) => { run(d, [{ transform: 'translateY(60vh)' }, { transform: 'translateY(-5vh)', offset: .6, easing: 'ease-in' }, { transform: 'none' }], 800, { delay: 420 + i * 120 }); d.firstChild.animate([{ transform: 'none' }, { transform: 'translateY(-14px)' }, { transform: 'none' }], { duration: 620, iterations: 12, delay: 1300 + i * 110 }); });
    run($('.bt-say'), [{ transform: 'translateX(-120vw) skewX(-24deg)' }, { transform: 'none' }], 560, { delay: 240 });
    for (let i = 0; i < 46; i++) { const c = document.createElement('i'); c.className = 'bt-paper'; c.style.cssText = `left:${Math.random() * 100}%;background:${['#D8F000', '#fff', p, '#37C5FF', '#FFC400'][i % 5]}`; $('.bt-win').append(c); c.animate([{ transform: `translateY(-12vh) rotate(0) skewX(-14deg)` }, { transform: `translateY(112vh) translateX(${Math.random() * 160 - 80}px) rotate(${Math.random() * 1400 - 700}deg) skewX(-14deg)` }], { duration: 2400 + Math.random() * 2200, delay: Math.random() * 1400, iterations: 3, fill: 'both' }); }
  };
  const key = (e) => { if (['Escape', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopPropagation(); won ? close() : win(); } else if (e.key === 'Tab') e.preventDefault(); };
  document.addEventListener('keydown', key, true); w.addEventListener('click', (e) => { if (!won) win(); else if (e.target.closest('button')) close(); });
  if (still) return win();

  const hero = $('.bt-hero'), foe = $('.bt-foe'), pose = (x) => { hero.innerHTML = heroSvg(me, { pose: x }); };
  const mark = (big, n) => { const m = $('.bt-mark'); m.innerHTML = MARK[me.weapon](p); const r = (big ? -8 : [-18, 24, -34, 12, -6][n % 5]), s = big ? 1.9 : .9 + n * .08; run(m, [{ transform: `rotate(${r}deg) scale(${s * .2},${s})`, opacity: 1 }, { transform: `rotate(${r}deg) scale(${s})`, opacity: 1, offset: .35 }, { transform: `rotate(${r}deg) scale(${s * 1.1},${s * .2})`, opacity: 0 }], big ? 620 : 330); };
  const shake = (k) => run(w, Array.from({ length: 8 }, (_, i) => ({ transform: i === 7 ? 'none' : `translate(${(i % 2 ? -1 : 1) * k * (1 - i / 8)}px,${(i % 3 - 1) * k * .6}px)` })), 260, { easing: 'linear' });
  play('whoosh'); run(w, [{ clipPath: 'polygon(0 0,0 0,-30% 100%,0 100%)' }, { clipPath: 'polygon(0 0,130% 0,100% 100%,0 100%)' }], 420, { fill: 'backwards' });
  run(foe, [{ transform: 'translateX(70vw) rotate(14deg)' }, { transform: 'none' }], 700, { delay: 200 }); foe.animate([{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }], { duration: 1500, iterations: 9 });
  run(hero, [{ transform: 'translateX(-70vw)' }, { transform: 'none' }], 620, { delay: 360 }); run($('.bt-name'), [{ transform: 'translateX(-110vw) skewX(-12deg)' }, { transform: 'translateX(0) skewX(-12deg)', offset: .22 }, { transform: 'translateX(2vw) skewX(-12deg)', offset: .84, easing: 'cubic-bezier(.7,0,1,.5)' }, { transform: 'translateX(120vw) skewX(-12deg)' }], 1750, { delay: 320 });
  at(700, () => play('oops'));
  at(2000, () => { play('swing'); run($('.bt-eyes'), [{ transform: 'translateX(-110%) skewY(-5deg)' }, { transform: 'translateX(0) skewY(-5deg)', offset: .2 }, { transform: 'translateX(1.5%) skewY(-5deg)', offset: .8, easing: 'cubic-bezier(.7,0,1,.5)' }, { transform: 'translateX(112%) skewY(-5deg)' }], 900); });
  let t = 2950; const blows = Math.max(3, Math.min(5, hits.length || 3));
  for (let i = 0; i < blows; i++) { at(t, () => {
    pose(i % 2 ? 'ready' : 'strike'); play('swing'); play('hit', i); navigator.vibrate?.(30); mark(false, i); shake(9 + i * 2);
    run(hero, [{ transform: 'none' }, { transform: `translateX(min(26vw, 300px)) rotate(${i % 2 ? -8 : 6}deg)`, offset: .4 }, { transform: 'none' }], 330); run(foe, [{ transform: 'none' }, { transform: `translateX(${30 + i * 8}px) rotate(${i % 2 ? 9 : -7}deg) scale(.94)`, offset: .3 }, { transform: 'none' }], 320);
    if (hits[i]) { const h = document.createElement('b'); h.textContent = hits[i].title; $('.bt-hits').append(h); run(h, [{ transform: 'translateY(30px) skewX(-12deg) scale(.3)' }, { transform: 'skewX(-12deg) scale(1.08)', offset: .3 }, { transform: 'skewX(-12deg) scale(1)' }], 380); }
  }); t += 400 - i * 25; }
  at(t + 160, () => { pose('ready'); w.classList.add('bt-charge'); play('whoosh'); run(hero, [{ transform: 'none' }, { transform: 'translateX(-5vw) scale(1.06,.9)' }], 420); });
  at(t + 720, () => { w.classList.remove('bt-charge'); w.classList.add('bt-flip'); pose('strike'); play('slam'); navigator.vibrate?.([80, 30, 120]); mark(true); shake(22); run(hero, [{ transform: 'translateX(-5vw)' }, { transform: 'translateX(min(58vw, 820px))' }], 260); $('.bt-hits').replaceChildren(); });
  at(t + 1120, () => { w.classList.remove('bt-flip'); foe.getAnimations().forEach(a => a.cancel()); foe.classList.add('bt-cut'); run($('.bt-half.a'), [{ transform: 'none' }, { transform: 'translate(-70px,-30px) rotate(-12deg)', offset: .3, easing: 'ease-in' }, { transform: 'translate(-190px,90vh) rotate(-50deg)' }], 900); run($('.bt-half.b'), [{ transform: 'none' }, { transform: 'translate(80px,10px) rotate(10deg)', offset: .3, easing: 'ease-in' }, { transform: 'translate(220px,90vh) rotate(60deg)' }], 900); });
  at(t + 1780, win);
});

// After a task is saved as finished: was it the last one of its project?
const mark = (id) => { const k = 'fm_won'; let s = []; try { s = JSON.parse(localStorage.getItem(k)) || []; } catch { /* first time */ } if (s.includes(id)) return false; try { localStorage.setItem(k, JSON.stringify([...s, id].slice(-200))); } catch { /* private mode */ } return true; };
const whole = (tasks, id) => { const l = tasks.filter(t => t.project_id === id); return l.length > 1 && l.every(t => t.status === 'done') ? l : null; };
const go = (l) => battle({ title: `${l[0].client_name ? `${l[0].client_name}: ` : ''}${l[0].project_title || 'The project'}`, tasks: l, team: [...new Set(l.map(t => t.assigned_to))] });
export const maybeWon = async (t, wait = 0) => { if (t?.status !== 'done' || !t.project_id || practicing()) return; try { const l = whole(await api.get('/tasks'), t.project_id); if (l && mark(t.project_id)) setTimeout(() => go(l), wait); } catch { /* the work is saved either way */ } };
// Projects that were finished while this person was away: they get to see their win too, once
export const wonWhileAway = (tasks, me, wait = 1600) => {
  let seen; try { seen = localStorage.getItem('fm_won_at'); localStorage.setItem('fm_won_at', String(Date.now())); } catch { return false; } if (!seen) return false;
  const ids = [...new Set(tasks.filter(t => t.assigned_to === me.id && t.project_id).map(t => t.project_id))];
  for (const id of ids) { const l = whole(tasks, id), last = l && Math.max(...l.map(t => new Date(t.completed_at || 0))); if (l && last > Number(seen) - 6e4 && mark(id)) { setTimeout(() => go(l), wait); return true; } } return false;
};
