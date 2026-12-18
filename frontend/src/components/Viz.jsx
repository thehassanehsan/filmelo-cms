import { useEffect, useMemo, useRef, useState } from 'react';
import { fmtCurrency } from './ui';

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));

// Every dot is one real thing. They gather into a bloom, grouped from the centre out.
export const Bloom = ({ groups, unit }) => {
  const total = groups.reduce((s, g) => s + g.count, 0);
  const [on, setOn] = useState(null);
  const canvas = useRef();
  const state = useRef({});
  state.current.on = on;
  const dots = useMemo(() => groups.flatMap((g, gi) => Array.from({ length: Math.min(g.count, 600) }, () => gi)), [groups]);

  useEffect(() => {
    const c = canvas.current, x = c.getContext('2d');
    const css = getComputedStyle(c), colors = groups.map(g => css.getPropertyValue(g.color).trim() || '#888');
    let raf, start = null, px = null, py = null, live = false;
    const still = reduced();
    const size = () => { const d = Math.min(devicePixelRatio || 1, 2), r = c.getBoundingClientRect(); c.width = r.width * d; c.height = r.height * d; return [r.width, r.height, d]; };
    let [w, h, d] = size();
    const ro = new ResizeObserver(() => { [w, h, d] = size(); if (still) draw(performance.now()); }); ro.observe(c);
    const n = dots.length, ease = (t) => 1 - Math.pow(1 - t, 4);
    const draw = (now) => {
      start ??= now; // the bloom opens when you first see it
      x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h);
      const R = Math.min(w, h) * .46, gap = R / Math.sqrt(Math.max(n, 12)), t = still ? 9 : (now - start) / 1000;
      for (let i = 0; i < n; i++) {
        const p = ease(Math.min(1, Math.max(0, (t - i / n * .9) / 1.1)));
        const a = i * GOLDEN + (still ? 0 : t * .05) + (1 - p) * 2.4, r = gap * Math.sqrt(i + .5) * (1.9 - .9 * p) ;
        const wave = still ? 0 : Math.sin(t * 1.3 - r * .035) * .12;
        let X = w / 2 + Math.cos(a) * r, Y = h / 2 + Math.sin(a) * r, s = Math.min(gap * .47, 30) * (.94 + wave) * p;
        if (px != null) { const dx = X - px, dy = Y - py, q = Math.hypot(dx, dy); if (q < 80) { const f = (1 - q / 80) * 16; X += dx / (q || 1) * f; Y += dy / (q || 1) * f; s *= 1 + (1 - q / 80) * .35; } }
        const g = dots[i], focus = state.current.on;
        x.globalAlpha = focus == null || focus === g ? 1 : .13;
        x.fillStyle = colors[g]; x.beginPath(); x.arc(X, Y, Math.max(.1, s), 0, 7); x.fill();
      }
      x.globalAlpha = 1;
    };
    const loop = (now) => { if (live) draw(now); raf = requestAnimationFrame(loop); };
    const io = new IntersectionObserver(([e]) => { live = e.isIntersecting; }); io.observe(c);
    if (still) draw(0); else raf = requestAnimationFrame(loop);
    const mv = (e) => { const r = c.getBoundingClientRect(); px = e.clientX - r.left; py = e.clientY - r.top; }, out = () => { px = null; };
    c.addEventListener('pointermove', mv); c.addEventListener('pointerleave', out);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); c.removeEventListener('pointermove', mv); c.removeEventListener('pointerleave', out); };
  }, [dots, groups]);

  return (
    <div className="bloom">
      <canvas ref={canvas} role="img" aria-label={`${total} ${unit}: ${groups.map(g => `${g.count} ${g.label}`).join(', ')}`}/>
      <div className="bloom-side">
        <strong>{on == null ? total : groups[on].count}</strong><span>{on == null ? `${unit}, one dot each` : groups[on].label}</span>
        <ul>{groups.map((g, i) => (
          <li key={g.label}><button onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)} onFocus={() => setOn(i)} onBlur={() => setOn(null)}>
            <i style={{ background: `var(${g.color})` }}/>{g.label}<b>{g.count}</b></button></li>))}</ul>
      </div>
    </div>
  );
};

// Money in on the left, money out on the right. Band height is the amount.
export const MoneyRiver = ({ income, expense }) => {
  const [on, setOn] = useState(null);
  const inn = income.reduce((s, c) => s + c.value, 0), out = expense.reduce((s, c) => s + c.value, 0);
  const max = Math.max(inn, out);
  if (!max) return <p className="text-muted" style={{ padding: '2rem 0' }}>Add an entry and the river starts to flow.</p>;
  const W = 1000, H = 380, gap = 12, rows = Math.max(income.length, expense.length + 1), scale = (H - 40 - gap * (rows - 1)) / max;
  const kept = inn - out;
  const right = kept > 0 ? [...expense, { name: 'Kept', value: kept, kept: true }] : expense;
  const lay = (list) => { const total = list.reduce((s, c) => s + c.value * scale, 0) + gap * (list.length - 1); let y = (H - total) / 2; return list.map(c => { const r = { ...c, y, h: Math.max(3, c.value * scale) }; y += c.value * scale + gap; return r; }); };
  const side = (list, left) => {
    const sum = list.reduce((s, c) => s + c.value, 0) * scale; let m = (H - sum) / 2;
    return lay(list).map(c => {
      const a = left ? 190 : 810, b = left ? 478 : 522, k = (a + b) / 2, h = c.h, hm = c.value * scale, y2 = m; m += hm;
      return { ...c, d: `M${a} ${c.y}C${k} ${c.y} ${k} ${y2} ${b} ${y2}L${b} ${y2 + hm}C${k} ${y2 + hm} ${k} ${c.y + h} ${a} ${c.y + h}Z`, tx: left ? 176 : 824, left };
    });
  };
  const bands = [...side(income, true), ...side(right, false)];
  const color = (b) => b.kept ? 'var(--river-kept)' : b.left ? 'var(--river-in)' : 'var(--river-out)';
  const mid = max * scale;
  return (
    <div className="river-wrap">
      <svg className="river" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Money in ${fmtCurrency(inn)}, money out ${fmtCurrency(out)}. ${bands.map(b => `${b.name} ${fmtCurrency(b.value)}`).join(', ')}`}>
        <defs><linearGradient id="sheen" x1="0" x2="1"><stop offset="0" stopColor="#fff" stopOpacity="0"/><stop offset=".5" stopColor="#fff" stopOpacity=".5"/><stop offset="1" stopColor="#fff" stopOpacity="0"/></linearGradient>
          <clipPath id="river-clip">{bands.map((b, i) => <path key={i} d={b.d}/>)}</clipPath></defs>
        <g className="river-bands">
          {bands.map((b, i) => <path key={b.name + b.left} d={b.d} fill={color(b)} style={{ '--i': i, opacity: on == null || on === i ? .92 : .2 }} onPointerEnter={() => setOn(i)} onPointerLeave={() => setOn(null)}/>)}
        </g>
        <g clipPath="url(#river-clip)" pointerEvents="none"><rect className="river-sheen" x="-400" width="400" height={H} fill="url(#sheen)"/></g>
        <rect x="474" y={(H - mid) / 2 - 6} width="52" height={mid + 12} rx="26" className="river-core"/>
        {bands.map((b, i) => (
          <g key={b.name + b.tx} className="river-label" style={{ opacity: on == null || on === i ? 1 : .35 }} textAnchor={b.left ? 'end' : 'start'}>
            <text x={b.tx} y={b.y + b.h / 2 - 3}>{b.name}</text><text x={b.tx} y={b.y + b.h / 2 + 17} className="amt">{fmtCurrency(b.value)}</text>
          </g>))}
      </svg>
      <ul className="river-list">{bands.map((b, i) => <li key={i}><i style={{ background: color(b) }}/>{b.name}<b>{b.left || b.kept ? '' : '−'}{fmtCurrency(b.value)}</b></li>)}</ul>
    </div>
  );
};
