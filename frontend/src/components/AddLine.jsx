import { useRef, useState } from 'react';
import { Plus } from '../lib/icons';
import { SaveBar } from './EditField';
import { toast } from './ui';

// Type, then Add or Cancel
export const AddLine = ({ label, placeholder, onAdd, children }) => {
  const [v, setV] = useState(''), [busy, setBusy] = useState(false), box = useRef();
  const add = async () => { if (!v.trim() || busy) return; setBusy(true); try { await onAdd(v.trim()); setV(''); box.current?.focus(); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  return <div className={`add-line ${v.trim() ? 'is-dirty' : ''}`}><div><Plus size={18} strokeWidth={3}/><input ref={box} value={v} maxLength={255} onChange={e => setV(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), add())} placeholder={placeholder} aria-label={placeholder} enterKeyHint="done"/></div>{v.trim() && <>{children}<SaveBar label={label} busy={busy} onSave={add} onCancel={() => setV('')}/></>}</div>;
};
