import { Heart, LayoutGrid } from '../lib/icons';
import { setStyle, useFeed } from '../lib/look';
import { toast } from './ui';

// Two looks, same work and same data. Change over, or back, in one tap.
const useLook = (after) => { const on = useFeed(), go = (v) => { if (v === (on ? 'feed' : 'classic')) return; setStyle(v); window.scrollTo(0, 0); after?.(); toast.success(v === 'feed' ? 'Feed look is on' : 'Classic look is on', { label: 'Switch back', run: () => setStyle(v === 'feed' ? 'classic' : 'feed') }); }; return [on, go]; };
export const StyleSwitch = ({ onChange }) => { const [on, go] = useLook(onChange); return <div className="switch-row style-row"><LayoutGrid size={22}/><div><b>Look</b></div><div className="two" role="group" aria-label="Look"><button data-quiet aria-pressed={on} onClick={() => go('feed')}>Feed</button><button data-quiet aria-pressed={!on} onClick={() => go('classic')}>Classic</button></div></div>; };
// On top of every page, next to light and dark
export const LookSwitch = () => { const [on, go] = useLook(); return <><div className="look-switch only-wide" data-tour="look" role="group" aria-label="Look"><button data-quiet aria-pressed={on} onClick={() => go('feed')}><Heart size={17}/> Feed</button><button data-quiet aria-pressed={!on} onClick={() => go('classic')}><LayoutGrid size={17}/> Classic</button></div>
  <button className="topbar-icon-btn look-btn" data-tour="look" data-quiet onClick={() => go(on ? 'classic' : 'feed')} aria-label={on ? 'Change to the classic look' : 'Change to the feed look'}>{on ? <LayoutGrid size={25}/> : <Heart size={23}/>}</button></>; };
