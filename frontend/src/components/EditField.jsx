import { useEffect, useRef, useState } from 'react';
import { Check, Pencil, X } from '../lib/icons';
import { Spinner, toast } from './ui';

// Anything typed into something that already exists: change it, then Save or Cancel. Nothing is saved behind your back.
export const EditField = ({ label, value, onSave, area, big, required, className = '', children, ...input }) => {
  const [v, setV] = useState(value ?? ''), [busy, setBusy] = useState(false), dirty = String(v) !== String(value ?? ''), Tag = area ? 'textarea' : 'input', bad = required && !String(v).trim();
  const last = useRef(value ?? ''); // someone else's change comes in, unless you are in the middle of typing
  useEffect(() => { const was = last.current; last.current = value ?? ''; setV(cur => String(cur) === String(was) ? value ?? '' : cur); }, [value]);
  const save = async () => { if (bad || busy) return; setBusy(true); try { const next = typeof v === 'string' ? v.trim() : v; if (await onSave(next) === false) setV(value ?? ''); else setV(next); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  const keys = (e) => { if (e.key === 'Escape' && dirty) { e.stopPropagation(); e.nativeEvent.stopImmediatePropagation(); setV(value ?? ''); } if (e.key === 'Enter' && (!area || e.metaKey || e.ctrlKey) && dirty) { e.preventDefault(); save(); } };
  return <div className={`edit ${big ? 'big' : ''} ${dirty ? 'is-dirty' : ''} ${className}`}>
    <label>{!big && label}<Tag className={area ? 'form-textarea' : 'form-input'} value={v} onChange={e => setV(e.target.value)} onKeyDown={keys} aria-label={big ? label : undefined} enterKeyHint={area ? undefined : 'done'} {...input}/>{big && !dirty && <Pencil className="edit-pen" size={20}/>}</label>
    {children}
    {dirty && <SaveBar busy={busy} bad={bad} onSave={save} onCancel={() => setV(value ?? '')}/>}</div>;
};
export const SaveBar = ({ busy, bad, onSave, onCancel, label = 'Save' }) => <div className="edit-acts"><button type="button" className="edit-save" disabled={busy || bad} onClick={onSave}>{busy ? <Spinner/> : <><Check size={18} strokeWidth={3}/> {label}</>}</button><button type="button" className="edit-cancel" disabled={busy} onClick={onCancel}><X size={18}/> Cancel</button></div>;
