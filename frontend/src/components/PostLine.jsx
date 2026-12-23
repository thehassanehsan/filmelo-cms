import { useState } from 'react';
import { Check, Copy, ExternalLink, Play } from '../lib/icons';
import { prettyDay, tasksChanged } from '../lib/tasks';
import { api } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { EditField } from './EditField';
import { BrandFace } from './BrandFace';
import { PickVideo, VideoChip, linkPost } from './PostLink';
import { Modal, toast } from './ui';

export const big = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${+(n / 1e3).toFixed(1)}k` : Number(n || 0).toLocaleString('en-US');
// The name the team gave it, or else how the caption begins
export const postName = (p, none = 'No caption') => p.alias || (p.caption ? firstLine(p.caption) : none);
const firstLine = (c) => String(c || '').split('\n').map(x => x.trim()).find(Boolean) || 'No caption';
const NUMBERS = [['views', 'Views'], ['reach', 'People reached'], ['likes', 'Likes'], ['comments', 'Comments'], ['shares', 'Shares'], ['saves', 'Saves'], ['follows', 'New followers']];

export const PostSheet = ({ p: was, brand, onClose }) => {
  const { user } = useAuth(), [p, setP] = useState(was), [copied, setCopied] = useState(false), [play, setPlay] = useState(false), stats = NUMBERS.filter(([k]) => p.stats?.[k] != null);
  const embed = /^https:\/\/www\.instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/.exec(p.url || '');
  const copy = async () => { try { await navigator.clipboard.writeText(p.caption); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { toast.error('Copying is not allowed here. Press and hold the text instead.'); } };
  return <Modal open onClose={onClose} title={`${p.type}, ${prettyDay(p.day, { weekday: 'long', day: 'numeric', month: 'long' })}`} size="modal-lg">
    <div className="post-sheet">
      {brand && <div className="post-who"><BrandFace brand={brand} size={40}/><b>{brand.name}</b></div>}
      {p.task_id ? <div className="went-videos"><VideoChip v={{ id: p.task_id, title: p.alias }} own={user.role === 'admin'}/>{user.role === 'admin' && <button type="button" className="few-more" onClick={async () => { try { await linkPost(p.task_id, {}); setP(o => ({ ...o, task_id: null, alias: null })); } catch (e) { toast.error(e.message); } }}>Not this one</button>}</div>
        : user.role === 'admin' && p.brand_id && <div className="post-which bare"><b>Which video is this?</b><PickVideo brand={p.brand_id} to={{ post_id: p.id }} hint={`${p.alias || ''} ${p.caption}`} onDone={t => setP(o => ({ ...o, task_id: t.id, alias: t.title }))}/></div>}
      {user.role === 'admin' && !p.task_id && <EditField label="Your name for it" value={p.alias || ''} maxLength={120} placeholder={postName({ caption: p.caption })} onSave={async v => { await api.put(`/posts/${p.id}`, { alias: v }); setP(o => ({ ...o, alias: v })); tasksChanged(); }}/>}
      {stats.length > 0 && <dl className="post-nums">{stats.map(([k, l]) => <div key={k}><dd>{big(p.stats[k])}</dd><dt>{l}</dt></div>)}</dl>}
      {play && embed && <iframe title="The post on Instagram" src={`https://www.instagram.com/${embed[1]}/${embed[2]}/embed/`} loading="lazy" allow="autoplay; encrypted-media; fullscreen"/>}
      <p className="post-caption selectable">{p.caption || 'This post has no caption.'}</p>
      <div className="post-sheet-acts">{embed && !play && <button className="btn btn-primary" onClick={() => setPlay(true)}><Play size={16}/> Show it here</button>}
        {p.url && <a className="btn btn-secondary" href={p.url} target="_blank" rel="noopener noreferrer">Instagram <ExternalLink size={15}/></a>}
        {p.caption && <button className="btn btn-secondary" onClick={copy}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? 'Copied' : 'Copy caption'}</button>}</div>
    </div></Modal>;
};

// One post that went out: the day, what it was, how it did. Tap for everything else.
export const PostLine = ({ p, brand }) => {
  const [open, setOpen] = useState(false);
  return <><button className="line post-line" onClick={() => setOpen(true)}>
    <span className="post-date"><b>{Number(p.day.slice(8))}</b><small>{prettyDay(p.day, { month: 'short' })}</small></span>
    <span className="line-text"><b>{postName(p)}</b><small>{[brand?.name, p.type].filter(Boolean).join(' · ')}</small></span>
    {p.stats?.views > 0 && <span className="post-views"><b>{big(p.stats.views)}</b><small>views</small></span>}</button>
    {open && <PostSheet p={p} brand={brand} onClose={() => setOpen(false)}/>}</>;
};
