import { PAINT, heroSvg } from '../lib/hero';
import { useFaces } from '../lib/faces';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { play } from '../lib/sound';
import { X, CheckCircle, AlertCircle, Info, EyeOff } from '../lib/icons';

// ── TOAST SYSTEM ──
let toastHandlers = [];
export const toast = {
  success: (msg, action) => toastHandlers.forEach(h => h({ type: 'success', msg, action, id: Math.random() })),
  error:   (msg) => { play('oops'); toastHandlers.forEach(h => h({ type: 'error',   msg, id: Math.random() })); },
  info:    (msg) => toastHandlers.forEach(h => h({ type: 'info',    msg, id: Math.random() })),
};

export const ToastContainer = () => {
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    const handler = (t) => {
      setToasts(prev => [...prev.slice(-2), t]);
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), t.action ? 6000 : 3500);
    };
    toastHandlers.push(handler);
    return () => { toastHandlers = toastHandlers.filter(h => h !== handler); };
  }, []);

  const icons = { success: <CheckCircle size={15}/>, error: <AlertCircle size={15}/>, info: <Info size={15}/> };
  return (
    <div className="toast-container" role="status" aria-live="polite">
      {toasts.map(t => (
        <div key={t.id} className={`toast ${t.type}`}>
          {icons[t.type]}
          <span>{t.msg}</span>
          {t.action && <button onClick={() => { t.action.run(); setToasts(prev => prev.filter(x => x.id !== t.id)); }}>{t.action.label}</button>}
        </div>
      ))}
    </div>
  );
};

// ── MODAL ──
export const Modal = ({ open, onClose, title, children, size = '', footer }) => {
  const box = useRef(), [ask, setAsk] = useState(false), leave = useRef();
  // Closing with something typed but not saved asks first
  leave.current = () => { if (box.current?.querySelector('.is-dirty')) setAsk(true); else onClose(); };
  useEffect(() => {
    if (!open) return undefined;
    setAsk(false);
    const handler = (e) => { if (e.key === 'Escape' && [...document.querySelectorAll('.modal-overlay')].pop() === box.current) leave.current(); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [open]);
  const saveAll = async () => { box.current.querySelectorAll('.is-dirty .edit-save').forEach(b => b.click()); for (let i = 0; i < 40; i++) { await new Promise(r => setTimeout(r, 100)); if (!box.current?.querySelector('.is-dirty')) { setAsk(false); onClose(); return; } } setAsk(false); };

  if (!open) return null;
  return createPortal(
    <div className="modal-overlay" ref={box} onMouseDown={(e) => e.target === e.currentTarget && leave.current()}>
      <div className={`modal ${size}`} role="dialog" aria-modal="true" aria-label={typeof title === 'string' ? title : undefined}>
        <div className="modal-header">
          <h3 className="modal-title">{title}</h3>
          <button className="modal-close" onClick={() => leave.current()} aria-label="Close"><X size={18}/></button>
        </div>
        <div className="modal-body">{children}</div>
        {ask && <div className="unsaved" role="alert"><b>You have a change that isn’t saved</b><div><button className="btn btn-primary" onClick={saveAll}>Save it</button><button className="btn btn-secondary" onClick={() => { setAsk(false); onClose(); }}>Throw it away</button></div></div>}
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>,
    document.body
  );
};

// ── HERO SCREEN ── one idea, one highlighted phrase, one or two actions
export const Hero = ({ eyebrow, children, text, actions, art }) => (
  <section className="hero photo">
    {eyebrow && <div className="hero-eyebrow">{eyebrow}</div>}
    <h1>{children}</h1>
    {text && <p>{text}</p>}
    {actions && <div className="hero-actions">{actions}</div>}
    {art && <div className="hero-art">{art}</div>}
  </section>
);

export const greeting = (name) => {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const first = name?.split(' ')[0];
  return first ? `${part}, ${first}` : part;
};

export const plural = (n, one, many = `${one}s`) => `${n} ${Number(n) === 1 ? one : many}`;

// ── ROLLING NUMBER ── digits roll up once
export const Roll = ({ value }) => {
  const s = String(value ?? '—');
  return (
    <span className="roll" role="text" aria-label={s}>
      {[...s].map((c, i) => <span key={`${i}${c}`} aria-hidden="true" style={{ '--i': i }}>{c}</span>)}
    </span>
  );
};

// ── PRIVATE ── only the super admin ever receives the flag this shows
export const PrivateTag = ({ on }) => on ? <span className="private-tag"><EyeOff size={13}/> Private</span> : null;

// ── AVATAR ──
// Their character when we know it, their initials when we don't
export const Avatar = ({ initials = '?', size = 'md', style = {}, who }) => {
  const a = useFaces()(who, initials);
  return a ? <div className={`avatar avatar-${size} has-face`} style={{ '--face': PAINT[a.color], ...style }} role="img" aria-label={initials} dangerouslySetInnerHTML={{ __html: heroSvg(a, { crop: true }) }}/> : <div className={`avatar avatar-${size}`} style={style}>{initials}</div>;
};

// ── BADGE ──
export const Badge = ({ status }) => {
  const label = (status || '').replace(/_/g, ' ');
  return <span className={`badge badge-${status}`}>{label}</span>;
};

// ── PRIORITY BADGE ──
export const PriorityBadge = ({ priority }) => (
  <span className={`priority-${priority}`}>{priority}</span>
);

// ── EMPTY STATE ──
export const EmptyState = ({ icon, title, description, action }) => (
  <div className="empty-state">
    {icon}
    <h3>{title}</h3>
    <p>{description}</p>
    {action && <div style={{ marginTop: '1rem' }}>{action}</div>}
  </div>
);

// ── SPINNER ──
export const Spinner = ({ size = '' }) => <div className={`spinner ${size}`} />;

// ── CONFIRM DIALOG ──
export const Confirm = ({ open, onClose, onConfirm, title, message, danger }) => (
  <Modal open={open} onClose={onClose} title={title}
    footer={
      <>
        <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={async () => { try { await onConfirm(); } catch (err) { toast.error(err.message); } onClose(); }}>
          Confirm
        </button>
      </>
    }>
    <p style={{ color: 'var(--text2)', fontSize: '0.9rem' }}>{message}</p>
  </Modal>
);

// ── PROGRESS BAR ──
export const ProgressBar = ({ value, max = 100, color }) => {
  const pct = Math.min(100, Math.round((value / max) * 100));
  return (
    <div className="progress-bar-track">
      <div className="progress-bar-fill" style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }} />
    </div>
  );
};

// ── DATE FORMAT ──
export const fmtDate = (d) => {
  if (!d) return '—';
  // A plain date means that calendar day everywhere, not midnight in London
  const plain = /^(\d{4})-(\d\d)-(\d\d)(T00:00:00(\.000)?Z)?$/.exec(d);
  const day = plain ? new Date(+plain[1], plain[2] - 1, +plain[3]) : new Date(d);
  return day.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

export const fmtCurrency = (n) => {
  if (n == null) return '—';
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 0 }).format(n);
};

export const timeAgo = (date) => {
  const diff = Date.now() - new Date(date).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1)  return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return `${d}d ago`;
};
