import { useState } from 'react';
import { api } from '../utils/api';
import { Check } from '../lib/icons';
import { tasksChanged } from '../lib/tasks';
import { BrandFace } from './BrandFace';
import { Modal, toast } from './ui';

const read = () => { try { return localStorage.getItem('fm_active') !== 'all'; } catch { return true; } };
// Active clients or everyone. Remembered, and shared by the board and the brands page.
export const useActive = () => { const [on, setOn] = useState(read); return [on, (v) => { setOn(v); try { localStorage.setItem('fm_active', v ? 'active' : 'all'); } catch { /* private mode */ } }]; };
export const ActiveSwitch = ({ on, set, active, all }) => <div className="two" role="group" aria-label="Which clients"><button aria-pressed={on} onClick={() => set(true)}>Active <b>{active}</b></button><button aria-pressed={!on} onClick={() => set(false)}>All <b>{all}</b></button></div>;

// Who is working with us right now
export const ChooseActive = ({ brands, onClose }) => {
  const [list, setList] = useState(brands);
  const flip = async (b) => {
    const put = (v) => setList(l => l.map(x => x.id === b.id ? { ...x, active: v } : x)); put(!b.active);
    try { await api.put(`/brands/${b.id}`, { active: !b.active }); tasksChanged(); toast.success(b.active ? `${b.name} is resting now` : `${b.name} is active`); } catch (e) { put(b.active); toast.error(e.message); }
  };
  return <Modal open onClose={onClose} title="Who is active?" footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}><p className="quiet-top">Tap a client you’re not working with right now. They leave the board and the posting schedule, and nothing is deleted.</p>
    <div className="who-active">{list.map(b => <button key={b.id} aria-pressed={b.active} onClick={() => flip(b)}><BrandFace brand={b} size={44}/><span>{b.name}<small>{b.active ? 'Active' : 'Resting'}</small></span><i><Check size={16} strokeWidth={3.5}/></i></button>)}</div></Modal>;
};
