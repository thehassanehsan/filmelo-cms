import { LayoutGrid } from '../lib/icons';
import { setStyle, useFeed } from '../lib/look';
import { toast } from './ui';

// Try the feed, or go back, in one tap. Nothing else changes: same work, same data.
export const StyleSwitch = ({ onChange }) => { const on = useFeed(), go = (v) => { if (v === (on ? 'feed' : 'classic')) return; setStyle(v); window.scrollTo(0, 0); onChange?.(); toast.success(v === 'feed' ? 'Feed look is on' : 'Classic look is on', { label: 'Switch back', run: () => setStyle(v === 'feed' ? 'classic' : 'feed') }); }; return <div className="switch-row style-row"><LayoutGrid size={22}/><div><b>Look</b></div><div className="two" role="group" aria-label="Look"><button data-quiet aria-pressed={on} onClick={() => go('feed')}>Feed</button><button data-quiet aria-pressed={!on} onClick={() => go('classic')}>Classic</button></div></div>; };
