import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Volume, VolumeOff, X } from '../lib/icons';
import { isApple, pushState, turnOff, turnOn } from '../lib/push';
import { setSound, soundOn } from '../lib/sound';
import { heroFor, heroSvg } from '../lib/hero';
import { Buddy } from './Buddy';
import { Spinner, toast } from './ui';

const flipPush = async (on) => on ? turnOff() : turnOn();
const WHY = { blocked: 'Turned off in this phone’s settings. Allow notifications for Filmelo there first.', install: 'On iPhone, add Filmelo to your Home Screen first.', none: 'This browser can’t do it. Open Filmelo in Chrome, then install it.' };

export const AlertSwitch = () => {
  const [s, setS] = useState(pushState), [busy, setBusy] = useState(false), on = s === 'on', able = on || s === 'off';
  const flip = async () => { setBusy(true); try { const n = await flipPush(on); setS(n); if (n === 'on') toast.success('This device gets notifications now'); } catch (e) { toast.error(e.status ? e.message : 'This device would not turn notifications on. Please try again.'); } finally { setBusy(false); } };
  return <div className="switch-row"><BellRing size={22}/><div><b>Phone notifications</b>{!able && <small>{WHY[s]} {s !== 'blocked' && <Link to="/get-app">How to</Link>}</small>}</div>{able && (busy ? <Spinner/> : <button className="flip" role="switch" aria-checked={on} aria-label="Phone notifications" onClick={flip}><i/></button>)}</div>;
};
export const SoundSwitch = () => { const [on, setOn] = useState(soundOn); return <div className="switch-row">{on ? <Volume size={22}/> : <VolumeOff size={22}/>}<div><b>Sounds</b></div><button className="flip" data-quiet role="switch" aria-checked={on} aria-label="Sounds" onClick={() => { setSound(!on); setOn(!on); }}><i/></button></div>; };

// Until someone has made their character, Home offers it
export const CharacterInvite = ({ user }) => { const [gone, setGone] = useState(() => { try { return localStorage.getItem('fm_char_later') === '1'; } catch { return true; } }); return user.avatar || gone ? null : <aside className="invite"><span className="hero-box" dangerouslySetInnerHTML={{ __html: heroSvg(heroFor(user.id), { pose: 'cheer' }) }}/><div><b>This is you. Change anything you like</b><small>Your character cheers when you finish a task, and fights when a project is won.</small></div><Link to={`/${user.role}/character`} className="btn btn-primary btn-sm">Make mine</Link><button className="invite-x" onClick={() => { try { localStorage.setItem('fm_char_later', '1'); } catch { /* private mode */ } setGone(true); }} aria-label="Not now"><X size={18}/></button></aside>; };

// Asked once on Home, in plain words. Closing it is remembered.
export const AlertInvite = () => {
  const [gone, setGone] = useState(() => { try { return localStorage.getItem('fm_push_later') === '1'; } catch { return true; } }), [s, setS] = useState(pushState), [busy, setBusy] = useState(false);
  if (gone || !['off', 'install'].includes(s)) return null;
  const later = () => { try { localStorage.setItem('fm_push_later', '1'); } catch { /* private mode */ } setGone(true); };
  const yes = async () => { setBusy(true); try { setS(await turnOn()); } catch (e) { toast.error(e.status ? e.message : 'That did not work. You can try again from the menu.'); } finally { setBusy(false); } };
  return <aside className="invite"><Buddy mood="cheer" size={58}/><div><b>Know the moment you get a task</b><small>{s === 'install' ? 'Add Filmelo to your Home Screen, then turn on notifications.' : `Filmelo can tell your ${isApple() || innerWidth < 768 ? 'phone' : 'computer'} right away.`}</small></div>
    {s === 'install' ? <Link to="/get-app" className="btn btn-primary btn-sm">Show me</Link> : <button className="btn btn-primary btn-sm" onClick={yes} disabled={busy}>{busy ? <Spinner/> : 'Turn on'}</button>}<button className="invite-x" onClick={later} aria-label="Not now"><X size={18}/></button></aside>;
};
