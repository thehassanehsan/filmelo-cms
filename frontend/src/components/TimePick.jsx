import { useState } from 'react';
import { clock } from '../lib/shoots';
import { SaveBar } from './EditField';

const PARTS = [['Morning', [6, 7, 8, 9, 10, 11]], ['Afternoon', [12, 13, 14, 15, 16, 17]], ['Evening', [18, 19, 20, 21, 22, 23]]], two = (n) => String(n).padStart(2, '0');
// A start time out of slots you tap, the same on every phone. First the hour, then the minutes if it isn't on the hour.
export const TimePick = ({ value, onChange, confirm }) => {
  const [draft, setDraft] = useState(null), now = draft ?? (value || ''), h = now ? Number(now.slice(0, 2)) : null, m = now ? now.slice(3) : null, set = (t) => confirm ? setDraft(t) : onChange(t), early = h !== null && h < 6;
  return <div className="time-pick">{(early ? [['Night', [0, 1, 2, 3, 4, 5]], ...PARTS] : PARTS).map(([name, hours]) => <div key={name} role="group" aria-label={name}><h5>{name}</h5><div>{hours.map(x => <button type="button" key={x} aria-pressed={h === x} onClick={() => set(h === x && !confirm ? '' : `${two(x)}:${m || '00'}`)}>{clock(`${two(x)}:00`)}</button>)}</div></div>)}
    {h !== null && <div role="group" aria-label="Minutes"><h5>Exactly</h5><div className="mins">{[...new Set(['00', '15', '30', '45', m])].sort().map(x => <button type="button" key={x} aria-pressed={m === x} onClick={() => set(`${two(h)}:${x}`)}>{`${h % 12 || 12}:${x}`}</button>)}</div></div>}
    {confirm && value && draft === null && <button type="button" className="few-more" onClick={() => onChange(null)}>No set time</button>}
    {confirm && draft !== null && draft !== value && <div className="edit is-dirty wide"><SaveBar label={`Save ${clock(draft)}`} onSave={() => onChange(draft)} onCancel={() => setDraft(null)}/></div>}</div>;
};
