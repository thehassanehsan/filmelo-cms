// A short burst of paper when a task is finished. Feedback, not decoration: it fires only on Done.
export const celebrate = (x = innerWidth / 2, y = innerHeight / 2) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const colors = ['#D4E800', '#14656D', '#FFFFFF', '#FF5FBB', '#6FD3D3'];
  for (let i = 0; i < 22; i++) {
    const bit = document.createElement('i');
    const size = 6 + Math.random() * 7;
    Object.assign(bit.style, { position: 'fixed', left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size * 0.6}px`, background: colors[i % colors.length], borderRadius: '2px', zIndex: 999, pointerEvents: 'none' });
    document.body.append(bit);
    const angle = Math.random() * Math.PI * 2, reach = 60 + Math.random() * 110;
    const dx = Math.cos(angle) * reach, dy = Math.sin(angle) * reach - 60, spin = Math.random() * 720 - 360;
    bit.animate([
      { transform: 'translate(0,0) rotate(0)', opacity: 1 },
      { transform: `translate(${dx}px,${dy}px) rotate(${spin * 0.6}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' },
      { transform: `translate(${dx * 1.15}px,${dy + 170}px) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 950 + Math.random() * 350, easing: 'cubic-bezier(.16,1,.3,1)' }).onfinish = () => bit.remove();
  }
};
