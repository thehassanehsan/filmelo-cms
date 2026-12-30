import { useState } from 'react';
import { createPortal } from 'react-dom';
import { api } from '../utils/api';
import { tasksChanged } from '../lib/tasks';
import { Pencil } from '../lib/icons';
import { Modal, Spinner, toast } from './ui';

export const renameCard = (id) => async (title) => { await api.put(`/board/cards/${id}`, { title }); tasksChanged(); };
// A pencil next to a name. Press it, write the new one, save. The new name stays, even when Trello is read again.
export const Rename = ({ name, what, onSave, text }) => {
  const [v, setV] = useState(null), [busy, setBusy] = useState(false), open = v !== null, same = !v?.trim() || v.trim() === name;
  const stop = (e) => e.stopPropagation(); // it also sits on cards that can be dragged
  const save = async (e) => { e.preventDefault(); if (same || busy) return; setBusy(true); try { await onSave(v.trim()); toast.success('Name changed'); setV(null); } catch (err) { toast.error(err.message); } finally { setBusy(false); } };
  return <span className="rename" onPointerDown={stop} onMouseDown={stop} onTouchStart={stop} onKeyDown={stop} onClick={stop}><button type="button" className={text ? 'rename-text' : 'rename-pen'} aria-label={`Rename ${name}`} title={`Rename this ${what}`} onClick={() => setV(name)}><Pencil size={18}/>{text && ' Rename'}</button>
    {open && createPortal(<Modal open onClose={() => setV(null)} title={`Rename this ${what}`}><form className="rename-box" onSubmit={save}><input className="form-input" autoFocus value={v} maxLength={200} onChange={e => setV(e.target.value)} onFocus={e => e.target.select()} aria-label={`New name for this ${what}`} enterKeyHint="done"/><div className="task-end"><button type="button" className="btn btn-secondary btn-lg" onClick={() => setV(null)}>Cancel</button><button className="btn btn-primary btn-lg task-save" disabled={same || busy}>{busy ? <Spinner/> : 'Save name'}</button></div></form></Modal>, document.body)}</span>;
};
