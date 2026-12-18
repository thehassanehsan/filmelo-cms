import { useState } from 'react';
import { Eye, EyeOff } from '../lib/icons';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { toast } from './ui';

// Super admin only: make a client, project or deal private, or show it again
export const HideButton = ({ kind, id, item, name, onChange }) => {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false);
  if (!user?.is_super || !('is_hidden' in item)) return null;
  const flip = async (e) => {
    e.stopPropagation(); setBusy(true);
    try {
      const r = await api.put(`/private/${kind}/${id || item.id}`, { hidden: !item.is_hidden });
      onChange(r.is_hidden);
      toast.success(r.is_hidden ? `${name} is now private. Only you can see it.` : `${name} is visible again.`);
    } catch (err) { toast.error(err.message); } finally { setBusy(false); }
  };
  const label = item.is_hidden ? `Show ${name} to everyone` : `Make ${name} private`;
  return <button type="button" className={`btn btn-ghost btn-icon ${item.is_hidden ? 'is-private' : ''}`} disabled={busy} onClick={flip} aria-label={label} title={label}>{item.is_hidden ? <EyeOff size={16}/> : <Eye size={16}/>}</button>;
};
