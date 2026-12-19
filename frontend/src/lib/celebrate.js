// A comic burst when something is finished. It fires only on Done, and never blocks a tap.
const burst = (n, r, q) => Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n - Math.PI / 2, d = i % 2 ? q : r * (.86 + (i * 37 % 10) / 36); return `${(Math.cos(a) * d).toFixed(1)},${(Math.sin(a) * d * .72).toFixed(1)}`; }).join(' ');
export const celebrate = (x = innerWidth / 2, y = innerHeight / 2) => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const w = document.createElement('div'); w.className = 'boom'; w.setAttribute('aria-hidden', 'true');
  w.style.left = `${Math.min(innerWidth - 120, Math.max(120, x))}px`; w.style.top = `${Math.max(120, y - 20)}px`;
  w.innerHTML = `<svg viewBox="-130 -100 260 200"><polygon points="${burst(13, 128, 88)}" fill="#0B0D12"/><polygon points="${burst(13, 118, 80)}" fill="#fff"/><polygon points="${burst(13, 104, 68)}" fill="#D8F000"/><text text-anchor="middle" y="15">DONE</text></svg>`;
  document.body.append(w);
  w.animate([{ transform: 'translate(-50%,-50%) scale(.2) rotate(-26deg)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1.12) rotate(-9deg)', opacity: 1, offset: .22 }, { transform: 'translate(-50%,-50%) scale(1) rotate(-7deg)', opacity: 1, offset: .72 }, { transform: 'translate(-50%,-70%) scale(.9) rotate(-4deg)', opacity: 0 }], { duration: 900, easing: 'cubic-bezier(.2,.9,.3,1)' }).onfinish = () => w.remove();
};
