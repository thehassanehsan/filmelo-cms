import { prettyDay, stageOf } from './tasks';
export const clock = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}${m ? `:${String(m).padStart(2, '0')}` : ''} ${h < 12 ? 'am' : 'pm'}`; };
// Filmed counts for good, even once the video has moved on to editing
export const isShot = (v) => v.was_shot || v.footage === 'shot' || v.footage === 'uploaded' || v.status !== 'todo';
export const isUp = (v) => v.was_uploaded || v.footage === 'uploaded' || v.status !== 'todo';
export const tally = (s) => ({ all: s.videos.length, shot: s.videos.filter(isShot).length, up: s.videos.filter(isUp).length });
export const shootWords = (s) => { const n = tally(s); return !n.all ? 'No videos listed yet' : n.up === n.all ? `All ${n.all} shot and uploaded` : n.shot === n.all ? `All ${n.all} shot, ${n.up} uploaded` : `${n.shot} of ${n.all} shot${n.up ? `, ${n.up} uploaded` : ''}`; };
export const shootDone = (s) => s.videos.length > 0 && s.videos.every(isUp);
export const dayLong = (d) => prettyDay(d, { weekday: 'long', day: 'numeric', month: 'long' });
export { stageOf };
