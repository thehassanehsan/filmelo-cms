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

// Clap's friends. Each one knows one part of Filmelo.
const Eyes = ({ a, b, y }) => <g className="buddy-eyes"><circle cx={a} cy={y} r="10"/><circle cx={b} cy={y} r="10"/><circle cx={a + 2} cy={y + 1} r="4.500" className="pupil"/><circle cx={b + 2} cy={y + 1} r="4.500" className="pupil"/></g>;
const Limbs = ({ l = 20, r = 100, y = 80, cheer }) => <><g className="buddy-legs"><path d="M46 112v17h-9M74 112v17h9"/></g><g className="buddy-arm left"><path d={cheer ? `M${l} ${y - 2}l-15-22` : `M${l} ${y}q-13 6-11 19`}/></g><g className="buddy-arm right"><path d={cheer ? `M${r} ${y - 2}l15-22` : `M${r} ${y}q13 6 11 19`}/></g></>;
export const PALS = { clap: 'Clap', lens: 'Lens', tick: 'Tick', ping: 'Ping' };
export const Pal = ({ who = 'clap', mood = 'happy', size = 110 }) => {
  if (who === 'clap') return <Buddy mood={mood} size={size}/>;
  const cheer = mood === 'cheer', mouth = <path d={MOUTH[mood]} className={cheer ? 'buddy-mouth' : 'buddy-line'}/>;
  return <svg className={`buddy pal p-${who} is-${mood}`} viewBox="0 0 120 140" width={size} height={size * 140 / 120} aria-hidden="true">
    {who === 'lens' && <><Limbs r={84} cheer={cheer}/><path d="M86 70l24-15v46l-24-15z" className="buddy-bar"/><rect x="14" y="48" width="74" height="66" rx="13" className="buddy-body"/><g className="pal-reel"><circle cx="34" cy="31" r="15" className="buddy-bar"/><circle cx="34" cy="31" r="5" className="pal-dot"/></g><g className="pal-reel"><circle cx="68" cy="28" r="18" className="buddy-bar"/><circle cx="68" cy="28" r="6" className="pal-dot"/></g><Eyes a={37} b={65} y={72}/><g transform="translate(-9 4)">{mouth}</g></>}
    {who === 'tick' && <><Limbs cheer={cheer}/><rect x="18" y="26" width="84" height="88" rx="10" className="buddy-body"/><rect x="42" y="14" width="36" height="22" rx="6" className="buddy-bar"/><path d="M50 25l7 7 13-14" className="pal-tick"/><Eyes a={43} b={77} y={64}/>{mouth}</>}
    {who === 'ping' && <><Limbs l={24} r={96} cheer={cheer}/><circle cx="60" cy="112" r="10" className="buddy-bar"/><path d="M60 18c-27 0-38 21-38 46v28L11 108h98L98 92V64c0-25-11-46-38-46z" className="buddy-body" strokeLinejoin="round"/><circle cx="60" cy="13" r="7" className="buddy-bar"/><Eyes a={45} b={75} y={62}/><g transform="translate(0 -3)">{mouth}</g></>}
  </svg>;
};
