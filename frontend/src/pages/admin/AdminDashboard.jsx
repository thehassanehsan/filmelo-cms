import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from '../../lib/icons';
import { Art } from '../../components/Art';
import { api } from '../../utils/api';
import { Avatar, Modal, Roll, Spinner, fmtCurrency, plural, toast } from '../../components/ui';

const PayOut = ({ p, onClose, onDone }) => {
  const [amount, setAmount] = useState(String(p.owed)), [busy, setBusy] = useState(false);
  const save = async (e) => { e.preventDefault(); setBusy(true); try { const r = await api.post(`/pay/${p.id}`, { amount }); onDone(); onClose(); toast.success(`${p.name.split(' ')[0]}’s ${fmtCurrency(amount)} is marked as paid`, { label: 'Undo', run: () => api.delete(`/pay/${r.id}`).then(onDone).catch(x => toast.error(x.message)) }); } catch (x) { toast.error(x.message); setBusy(false); } };
  return <Modal open onClose={onClose} title={`Paid ${p.name}?`}><form onSubmit={save}><div className="modal-body"><label className="form-label" htmlFor="paid-amount">How much did you hand over?</label><input id="paid-amount" className="form-input" type="number" inputMode="decimal" min="0.01" step="0.01" max={p.owed} value={amount} onChange={e => setAmount(e.target.value)} autoFocus/><p className="quiet" style={{ marginTop: '.8rem' }}>Filmelo only keeps the record. It doesn’t send money.</p></div>
    <div className="modal-footer"><button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={busy || !(Number(amount) > 0)}><Check size={17} strokeWidth={3}/> Mark as paid</button></div></form></Modal>;
};

// Money answers one question first: who do I owe, and how much
export const AdminDashboard = () => {
  const [team, setTeam] = useState(null), [bills, setBills] = useState(null), [error, setError] = useState(''), [pay, setPay] = useState(null);
  const load = () => { setError(''); api.get('/pay').then(setTeam).catch(e => setError(e.message)); api.get('/dashboard/stats').then(s => setBills(s.pending_invoices)).catch(() => {}); };
  useEffect(load, []);
  if (error) return <div className="card"><p>{error}</p><button className="btn btn-primary" style={{ marginTop: '1rem' }} onClick={load}>Try again</button></div>;
  if (!team) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const list = [...team].sort((a, b) => b.owed - a.owed || a.name.localeCompare(b.name)), total = list.reduce((n, p) => n + p.owed, 0);
  return <div className="owe">
    <header><small>You owe the team</small><h1><Roll value={fmtCurrency(total)}/></h1><p>{total ? 'For finished videos that haven’t been paid yet.' : 'Everyone is paid up.'}</p><Art id="knot" size={190}/></header>
    <ul>{list.map(p => <li key={p.id} className={p.owed ? '' : 'nil'}><Avatar initials={p.avatar_initials || p.name[0]} size="lg"/><span><b>{p.name}</b><small>{[p.done ? `${plural(p.done, 'video')} finished` : 'Nothing finished yet', p.coming > 0 && `${fmtCurrency(p.coming)} more when ${p.open === 1 ? 'the open one is' : `${p.open} open ones are`} done`].filter(Boolean).join(' · ')}</small>{p.unpriced > 0 && <Link className="owe-hint" to={`/admin/crew/${p.id}`}>{p.unpriced} finished without a pay amount. Set {p.name.split(' ')[0]}’s rate</Link>}</span><strong>{fmtCurrency(p.owed)}</strong>{p.owed > 0 ? <button className="btn btn-primary btn-sm" onClick={() => setPay(p)} aria-label={`Mark ${p.name} as paid`}>Mark paid</button> : <em>{p.paid > 0 ? 'Paid up' : ''}</em>}</li>)}{!list.length && <li><p>Add someone to the team and what they earn shows here.</p></li>}</ul>
    <nav><Link to="/admin/earnings"><span><b>Team pay</b><small>Every video and what it earned</small></span><ArrowRight size={20}/></Link><Link to="/admin/invoices"><span><b>Invoices</b><small>{bills == null ? 'What clients owe you' : bills ? `${plural(bills, 'invoice')} not paid yet` : 'Nothing waiting'}</small></span><ArrowRight size={20}/></Link></nav>
    {pay && <PayOut p={pay} onClose={() => setPay(null)} onDone={load}/>}</div>;
};
