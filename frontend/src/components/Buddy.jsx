// Clap, Filmelo's clapperboard: cheers when work is finished, sweats when something is late, naps at night
const MOUTH = { happy: 'M46 88q14 13 28 0', cheer: 'M44 84q16 24 32 0z', worry: 'M48 93q6-8 12 0t12 0', sleep: 'M54 91q6 5 12 0' };
export const Buddy = ({ mood = 'happy', size = 120, className = '' }) => (
  <svg className={`buddy is-${mood} ${className}`} viewBox="0 0 120 140" width={size} height={size * 140 / 120} aria-hidden="true">
    <g className="buddy-legs"><path d="M46 112v17h-9M74 112v17h9"/></g>
    <g className="buddy-arm left"><path d={mood === 'cheer' ? 'M20 78L5 56' : 'M20 80Q7 86 9 99'}/></g>
    <g className="buddy-arm right"><path d={mood === 'cheer' ? 'M100 78l15-22' : 'M100 80q13 6 11 19'}/></g>
    <rect x="17" y="44" width="86" height="70" rx="7" className="buddy-body"/>
    <rect x="17" y="34" width="86" height="15" className="buddy-bar"/><path d="M27 34l-8 15M49 34l-8 15M71 34l-8 15M93 34l-8 15" className="buddy-stripe"/>
    <g className="buddy-clap"><rect x="17" y="18" width="86" height="15" className="buddy-bar"/><path d="M25 18l8 15M47 18l8 15M69 18l8 15M91 18l8 15" className="buddy-stripe"/></g>
    {mood === 'sleep' ? <path d="M36 71q7 6 14 0M70 71q7 6 14 0" className="buddy-line"/> : <g className="buddy-eyes"><circle cx="43" cy="69" r="10"/><circle cx="77" cy="69" r="10"/><circle cx="45" cy="70" r="4.500" className="pupil"/><circle cx="79" cy="70" r="4.500" className="pupil"/></g>}
    <path d={MOUTH[mood]} className={mood === 'cheer' ? 'buddy-mouth' : 'buddy-line'}/>
    {mood === 'worry' && <path d="M98 50q7 10 0 14t-4-6z" className="buddy-drop"/>}
    {mood === 'sleep' && <text x="98" y="30" className="buddy-z">z</text>}
  </svg>
);
export const nightTime = () => { const h = new Date().getHours(); return h >= 23 || h < 5; };
