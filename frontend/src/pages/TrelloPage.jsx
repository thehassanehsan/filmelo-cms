import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useGet } from '../lib/useGet';
import { Check, ExternalLink, MessageSquare, Search } from '../lib/icons';
import { prettyDay, today } from '../lib/tasks';
import { homePath } from '../components/Sidebar';
import { BrandFace, Pace } from '../components/BrandFace';
import { Modal, Spinner, plural, timeAgo } from '../components/ui';

export const PIECE = { DONE: ['Ready', 'ok'], POSTED: ['Posted', 'ok'], EDIT: ['Editing', 'go'], REV: ['Revision', 'warn'] };
const progress = (c) => c.checklist?.total ? c.checklist : c.items?.length ? { done: c.items.filter(i => PIECE[i.status]?.[1] === 'ok').length, total: c.items.length } : null;

const Card = ({ c, onOpen }) => {
  const p = progress(c), due = c.due?.slice(0, 10), late = due && due < today() && !c.done && !(p && p.done >= p.total);
  return (
    <button className={`tcard trello-card ${c.done ? 'is-done' : ''}`} onClick={() => onOpen(c)}>
      {c.labels?.length > 0 && <span className="tcard-labels">{c.labels.map(l => <span key={l} className="tlabel">{l}</span>)}</span>}
      <b className="tcard-title">{c.name}</b>
      {p && <><Pace value={p.done / p.total} label={`${p.done} of ${p.total} done`}/><span className="trello-num">{p.done} of {p.total} done</span></>}
      {(due || c.comments > 0) && <span className="trello-meta">{due && <span className={`due ${late ? 'late' : ''}`}>{prettyDay(due, { day: 'numeric', month: 'short' })}</span>}{c.comments > 0 && <span><MessageSquare size={15}/> {c.comments}</span>}</span>}
    </button>
  );
};

// The team's Trello board, as ORION last read it
export const TrelloPage = () => {
  const { user } = useAuth(), got = useGet(['/brands/trello']);
  const [q, setQ] = useState(''), [only, setOnly] = useState(null), [open, setOpen] = useState(null);
  if (!got) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const { lists, read_at } = got[0], hit = (c) => `${c.name} ${(c.labels || []).join(' ')} ${(c.items || []).map(i => i.name).join(' ')}`.toLowerCase().includes(q.toLowerCase());
  const shown = lists.filter(l => only == null || l.name === only).map(l => ({ ...l, cards: l.cards.filter(hit) })).filter(l => !q || l.cards.length);
  return (
    <div className="trello-page">
      <div className="filters trello-top">
        <div className="search-bar"><Search size={16}/><input value={q} onChange={e => setQ(e.target.value)} placeholder="Find a card" aria-label="Find a card"/></div>
        <p>{plural(lists.reduce((n, l) => n + l.cards.length, 0), 'card')} in {plural(lists.length, 'list')}{read_at ? `. ORION read Trello ${timeAgo(read_at)}.` : '.'}</p>
        {lists.length > 1 && <div className="chips"><button className={`btn btn-sm ${only == null ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setOnly(null)}>All</button>{lists.map(l => <button key={l.name} className={`btn btn-sm ${only === l.name ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setOnly(only === l.name ? null : l.name)}>{l.name}</button>)}</div>}
      </div>
      {shown.length === 0 ? <div className="card"><p>{q ? 'No card matches that.' : 'The board appears here once ORION has read Trello.'}</p></div> :
      <div className={`tboard ${only != null ? 'one' : ''}`}>{shown.map(l => (
        <section key={l.name} className="tlist" aria-label={l.name}>
          <header>{l.brand && <BrandFace brand={l.brand} size={34}/>}{l.brand ? <Link to={`${homePath(user.role)}/brands/${l.brand.id}`}>{l.name}</Link> : <b>{l.name}</b>}<span>{l.cards.length}</span></header>
          <div className="tlist-cards">{l.cards.map(c => <Card key={c.id || c.url || c.name} c={c} onOpen={setOpen}/>)}{l.cards.length === 0 && <p className="bare-note">No cards.</p>}</div>
        </section>))}</div>}
      <Modal open={!!open} onClose={() => setOpen(null)} title={open?.name}>{open && <div className="modal-body">
        {open.items?.length > 0 ? <div className="pieces">{open.items.map((it, i) => { const [label, tone] = PIECE[it.status] || ['To do', '']; return <div key={i}><i className={tone}>{tone === 'ok' ? <Check size={13}/> : i + 1}</i><span>{it.name}</span><em className={tone}>{label}</em></div>; })}</div> : <p>{open.checklist?.total ? `${open.checklist.done} of ${open.checklist.total} checklist items done.` : 'This card has no list to show here.'}</p>}
        {open.url && <a className="btn btn-primary" style={{ marginTop: '1.2rem' }} href={open.url} target="_blank" rel="noopener noreferrer">Open in Trello <ExternalLink size={15}/></a>}</div>}</Modal>
    </div>
  );
};
