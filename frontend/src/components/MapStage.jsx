import { useCallback, useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { Maximize, Minus, Plus } from '../lib/icons';

// A surface you can drag, pinch and zoom. World point 0,0 sits in the middle.
export const MapStage = forwardRef(({ bounds, children, label }, ref) => {
  const box = useRef(), world = useRef(), v = useRef({ x: 0, y: 0, k: 1 }), fingers = useRef(new Map()), moved = useRef(false);
  const apply = useCallback((smooth) => {
    const { x, y, k } = v.current;
    world.current.style.transition = smooth ? 'transform .9s cubic-bezier(.16,1,.3,1)' : 'none';
    world.current.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    box.current.style.setProperty('--gx', `${x}px`); box.current.style.setProperty('--gy', `${y}px`); box.current.style.setProperty('--gk', k);
  }, []);
  const fit = useCallback((smooth = true, panel = 0) => {
    const r = box.current.getBoundingClientRect(), small = r.width <= 768, W = r.width - (small ? 12 : 170) - panel, H = r.height - (small ? 330 : 265);
    const k = Math.min(1.15, Math.max(.3, Math.min(W / bounds.w, H / bounds.h)));
    if (bounds.tall) { const q = Math.min(1, (r.width - 8) / bounds.w); v.current = { k: q, x: 0, y: bounds.h * q / 2 - r.height / 2 + 148 }; apply(smooth); return; } // a long street starts at its top
    v.current = { k, x: -(bounds.cx || 0) * k - panel / 2, y: -(bounds.cy || 0) * k }; apply(smooth);
  }, [bounds, apply]);
  const zoom = useCallback((f, px = 0, py = 0, smooth) => {
    const o = v.current, k = Math.min(2.4, Math.max(.25, o.k * f)), q = k / o.k;
    if (bounds.tall) { const q = Math.min(1, (r.width - 8) / bounds.w); v.current = { k: q, x: 0, y: bounds.h * q / 2 - r.height / 2 + 148 }; apply(smooth); return; } // a long street starts at its top
    v.current = { k, x: px - (px - o.x) * q, y: py - (py - o.y) * q }; apply(smooth);
  }, [apply]);
  useImperativeHandle(ref, () => ({
    // On a phone the details cover the lower half, so bring the point up into view
    centre: (x, y) => { const k = Math.max(v.current.k, .8); v.current = { k, x: -x * k, y: -y * k - box.current.clientHeight * .24 }; apply(true); }, fit,
  }), [apply, fit]);

  useEffect(() => { fit(false); }, [fit]);
  useEffect(() => {
    const el = box.current;
    const at = (e) => { const r = el.getBoundingClientRect(); return [e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2]; };
    const wheel = (e) => { e.preventDefault(); const [x, y] = at(e); if (e.ctrlKey || !e.shiftKey) zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .0016)), x, y); };
    const down = (e) => { fingers.current.set(e.pointerId, at(e)); moved.current = false; };
    const move = (e) => {
      const f = fingers.current, was = f.get(e.pointerId); if (!was) return;
      const p = at(e);
      if (f.size === 1) {
        if (!moved.current && Math.hypot(p[0] - was[0], p[1] - was[1]) < 5) return;
        if (!moved.current) { moved.current = true; el.dataset.moved = '1'; el.setPointerCapture(e.pointerId); el.classList.add('grabbing'); }
        v.current.x += p[0] - was[0]; v.current.y += p[1] - was[1]; apply();
      } else {
        moved.current = true;
        const other = [...f.entries()].find(([id]) => id !== e.pointerId)[1];
        zoom(Math.hypot(p[0] - other[0], p[1] - other[1]) / (Math.hypot(was[0] - other[0], was[1] - other[1]) || 1), (p[0] + other[0]) / 2, (p[1] + other[1]) / 2);
      }
      f.set(e.pointerId, p);
    };
    const up = (e) => { fingers.current.delete(e.pointerId); el.classList.remove('grabbing'); setTimeout(() => { delete el.dataset.moved; }, 0); };
    const click = (e) => { if (moved.current) { e.stopPropagation(); e.preventDefault(); moved.current = false; } };
    el.addEventListener('wheel', wheel, { passive: false }); el.addEventListener('pointerdown', down); el.addEventListener('click', click, true);
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    return () => { el.removeEventListener('wheel', wheel); el.removeEventListener('pointerdown', down); el.removeEventListener('click', click, true); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, [apply, zoom]);

  return (
    <div className="stage" ref={box} role="group" aria-label={label}>
      <div className="stage-cam"><div className="stage-world" ref={world}>{children}</div></div>
      <div className="stage-tools">
        <button onClick={() => zoom(1.3, 0, 0, true)} aria-label="Zoom in"><Plus size={18}/></button>
        <button onClick={() => zoom(1 / 1.3, 0, 0, true)} aria-label="Zoom out"><Minus size={18}/></button>
        <button onClick={() => fit(true)} aria-label="Show everything"><Maximize size={17}/></button>
      </div>
    </div>
  );
});
