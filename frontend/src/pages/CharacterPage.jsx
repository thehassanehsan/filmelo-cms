import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../utils/api';
import { Dice, Sword } from '../lib/icons';
import { battle } from '../lib/battle';
import { celebrate } from '../lib/celebrate';
import { setMine } from '../lib/faces';
import { HAIR, PAINT, PARTS, SKIN, heroFor, heroSvg, randomHero } from '../lib/hero';
import { play } from '../lib/sound';
import { SaveBar } from '../components/EditField';
import { toast } from '../components/ui';

const TABS = [['Look', [['skin', 'Skin', SKIN], ['hair', 'Hair'], ['hairColor', 'Hair colour', HAIR], ['eyes', 'Eyes']]], ['Outfit', [['outfit', 'Clothes'], ['color', 'Colour', PAINT], ['extra', 'Extra']]], ['Weapon', [['weapon', 'For big wins']]]];
const COLOR = { skin: ['Lightest', 'Light', 'Tan', 'Brown', 'Dark', 'Darkest'], hairColor: ['Black', 'Dark brown', 'Brown', 'Blond', 'Grey', 'Red', 'Blue', 'Pink'], color: ['Red', 'Orange', 'Yellow', 'Green', 'Sky', 'Blue', 'Purple', 'Pink'] };
const Draw = ({ a, pose, crop }) => <span className="hero-box" dangerouslySetInnerHTML={{ __html: heroSvg(a, { pose, crop }) }}/>;

// Everyone makes their own character. It cheers for each finished task and fights for each finished project.
export const CharacterPage = () => {
  const { user } = useAuth(), [saved, setSaved] = useState(() => heroFor(user.id, user.avatar)), [a, setA] = useState(saved), [tab, setTab] = useState(0), [pose, setPose] = useState('idle'), [busy, setBusy] = useState(false), dirty = JSON.stringify(a) !== JSON.stringify(saved);
  const change = (o) => { setA(x => ({ ...x, ...o })); setPose('weapon' in o ? 'ready' : 'idle'); play('tap'); };
  const save = async () => { setBusy(true); try { const r = await api.put('/auth/avatar', a); setSaved(r); setA(r); user.avatar = r; setMine(r, user.avatar_initials); setPose('cheer'); play('jump'); toast.success('That’s you now'); setTimeout(() => setPose('idle'), 1500); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  const asMe = (f) => { const was = saved; setMine(a, user.avatar_initials); const back = () => setMine(was, user.avatar_initials); Promise.resolve(f()).then(() => setTimeout(back, 1700)); };
  return <div className={`maker ${dirty ? 'is-dirty' : ''}`}>
    <section className="maker-show" style={{ '--p': PAINT[a.color] }}><div key={pose} className={`maker-hero is-${pose}`}><Draw a={a} pose={pose}/></div><div className="maker-try"><button className="btn btn-secondary" data-quiet onClick={() => asMe(() => celebrate(innerWidth / 2, innerHeight / 2))}>See a finished task</button><button className="btn btn-primary" data-quiet onClick={() => asMe(() => battle({ title: new Date().toLocaleDateString('en-GB', { month: 'long' }), tasks: ['Opening reel', 'Menu video', 'Behind the scenes', 'Chef’s special', 'Weekend offer'].map(title => ({ title })) }))}><Sword size={19}/> See a finished project</button></div></section>
    <section className="maker-picks"><div className="maker-tabs" role="group" aria-label="What to change">{TABS.map(([n], i) => <button key={n} aria-pressed={tab === i} onClick={() => setTab(i)}>{n}</button>)}<button className="dice" onClick={() => { change(randomHero()); setPose('both'); }}><Dice size={22}/> Surprise me</button></div>
      {TABS[tab][1].map(([k, label, colors]) => <div key={k}><h3>{label}</h3><div className={colors ? 'maker-dots' : 'maker-grid'} role="group" aria-label={label}>{(colors || PARTS[k]).map((x, i) => colors
        ? <button key={x} style={{ background: x }} aria-pressed={a[k] === i} aria-label={COLOR[k][i]} title={COLOR[k][i]} onClick={() => change({ [k]: i })}/>
        : <button key={x} aria-pressed={a[k] === i} onClick={() => change({ [k]: i })}><Draw a={{ ...a, [k]: i }} crop={['hair', 'eyes', 'extra'].includes(k)} pose={k === 'weapon' ? 'ready' : 'idle'}/>{x}</button>)}</div></div>)}
      {dirty && <div className="maker-save"><SaveBar busy={busy} onSave={save} onCancel={() => { setA(saved); setPose('idle'); }} label="Save my character"/></div>}</section>
  </div>;
};
