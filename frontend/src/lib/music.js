import { useSyncExternalStore } from 'react';
import { serverAt } from '../utils/api';

// The soundtrack: whatever songs an admin uploaded, one after the other, the same for everyone.
// Each person decides on their own device whether it plays and how loud.
const read = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } };
let S = { tracks: [], at: 0, on: read('fm_music', 'on') === 'on', max: .2, vol: Math.min(1, Math.max(0, Number(read('fm_music_level', '1')) || 0)), playing: false }, el = null, quiet = 0, away = false, bad = 0, ready = false;
const ears = new Set(), set = (o) => { S = { ...S, ...o }; ears.forEach(f => f()); };
export const useMusic = () => useSyncExternalStore(f => { ears.add(f); return () => ears.delete(f); }, () => S);

// The real loudness is the limit an admin set, times this person's own slider. iPhones ignore a player's volume,
// so the sound goes through a mixer there, which they do obey.
let mix = null, knob = null; const iPhone = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1));
const level = () => Math.min(1, Math.max(0, S.max * S.vol));
const loud = () => { if (!el) return; if (iPhone && !mix) { const C = window.AudioContext || window.webkitAudioContext; mix = new C(); knob = mix.createGain(); mix.createMediaElementSource(el).connect(knob); knob.connect(mix.destination); } if (knob) knob.gain.value = level(); else el.volume = level(); };
const player = () => { if (el) return el; el = new Audio(); el.crossOrigin = 'anonymous'; el.preload = 'auto'; loud(); el.addEventListener('ended', () => next()); el.addEventListener('play', () => { bad = 0; set({ playing: true }); }); el.addEventListener('pause', () => set({ playing: false })); el.addEventListener('error', () => { set({ playing: false }); if (el.src && ++bad < Math.max(2, S.tracks.length)) setTimeout(() => next(), 900); }); return el; };
const tell = () => { const t = S.tracks[S.at]; if (t && 'mediaSession' in navigator) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: 'Filmelo' }); navigator.mediaSession.setActionHandler('nexttrack', () => next()); navigator.mediaSession.setActionHandler('previoustrack', () => prev()); } catch { /* older browser */ } } };
const go = () => { const t = S.tracks[S.at]; if (!t || !S.on || quiet > 0 || away || !ready) return; const a = player(), src = `${serverAt}/music/${t.id}/file?v=2`; if (a.dataset.id !== t.id) { a.dataset.id = t.id; a.src = src; tell(); } loud(); if (mix && mix.state !== 'running') mix.resume().catch(() => {}); a.play().catch(() => {}); };
const jump = (i) => { if (!S.tracks.length) return; bad = Math.min(bad, S.tracks.length); set({ at: (i + S.tracks.length) % S.tracks.length }); if (el && S.tracks.length === 1) el.currentTime = 0; go(); };
export const next = () => jump(S.at + 1), prev = () => { if (el && el.currentTime > 4) { el.currentTime = 0; return; } jump(S.at - 1); };
export const choose = (id) => { const i = S.tracks.findIndex(t => t.id === id); if (i >= 0) { ready = true; setOn(true); jump(i); } };
export const setOn = (on) => { write('fm_music', on ? 'on' : 'off'); ready = true; set({ on }); if (on) go(); else el?.pause(); };
export const setVol = (vol) => { write('fm_music_level', String(vol)); set({ vol }); loud(); };
let trying = false;
export const tryMax = (max) => { trying = max !== null; if (trying) { set({ max }); loud(); } else loadMusic(); }; // only heard here until it is saved
// Steps aside while a video is open
export const hush = (on) => { quiet = Math.max(0, quiet + (on ? 1 : -1)); if (quiet) el?.pause(); else go(); };
export const loadMusic = async () => { try { const r = await fetch(`${serverAt}/music/now`); if (!r.ok) return; const { tracks, max } = await r.json(); if (!Array.isArray(tracks)) return; if (!trying) { set({ max }); loud(); } const now = S.tracks[S.at]?.id, i = tracks.findIndex(t => t.id === now); set({ tracks, at: i >= 0 ? i : Math.floor(Math.random() * Math.max(1, tracks.length)) }); if (now && i < 0) { el?.pause(); if (el) el.dataset.id = ''; } go(); } catch { /* no music today */ } };

if (typeof window !== 'undefined') {
  // Browsers only allow sound after the first touch, so that is when it starts
  const wake = () => { if (ready) return; ready = true; go(); }; for (const e of ['pointerup', 'keydown']) window.addEventListener(e, wake, { passive: true });
  document.addEventListener('visibilitychange', () => { away = document.hidden; if (away) el?.pause(); else { loadMusic(); go(); } });
  setInterval(() => { if (!document.hidden) loadMusic(); }, 60000); // a new limit reaches pages that are already open
  window.addEventListener('load', () => setTimeout(loadMusic, 600));
}
