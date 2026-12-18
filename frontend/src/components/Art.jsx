import { useRef } from 'react';
import { artUrl } from '../lib/art';

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A floating 3D object that leans towards the pointer
export const Art = ({ id, size = 160, small, float = true, className = '' }) => {
  const ref = useRef();
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    ref.current.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - .5) * -22}deg`);
    ref.current.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - .5) * 26}deg`);
  };
  const reset = () => { ref.current.style.setProperty('--rx', '0deg'); ref.current.style.setProperty('--ry', '0deg'); };
  return (
    <span ref={ref} className={`art ${float ? 'floats' : ''} ${className}`} style={{ '--size': `${size}px` }} onPointerMove={move} onPointerLeave={reset} aria-hidden="true">
      <img src={id === 'knot' && !small && !still() ? artUrl('spin') : artUrl(id, small)} alt="" draggable="false" loading="lazy" width={small ? 240 : 640} height={small ? 240 : 640}/>
    </span>
  );
};
