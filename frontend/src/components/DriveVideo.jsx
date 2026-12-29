import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { hush } from '../lib/music';
import { driveId, isDriveFile, toEmbedUrl } from '../lib/video';
import { ExternalLink, Film, Image, Play } from '../lib/icons';
import { PracticeVideo, isPractice } from './PracticeVideo';
import { toast } from './ui';

// The video itself, playing here. Filmelo's music is quiet while it's open.
export const Player = ({ link, title }) => {
  const url = toEmbedUrl(link), practice = isPractice(link);
  useEffect(() => { if (!url || practice) return undefined; hush(true); return () => hush(false); }, [url, practice]);
  if (practice) return <div className="practice-frame"><PracticeVideo/></div>;
  return url ? <div className="drive-video"><iframe src={url} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen/></div>
    : <a href={link} target="_blank" rel="noopener noreferrer" className="btn btn-secondary">Open the file <ExternalLink size={16}/></a>;
};

// A still of the video. Drive only gives one when the file is shared, so there is always a plain tile behind it.
export const Still = ({ link, kind }) => {
  const [bad, setBad] = useState(false), id = !isPractice(link) && driveId(link), I = kind === 'static' ? Image : Film;
  return <span className="still">{id && !bad ? <img src={`https://drive.google.com/thumbnail?id=${id}&sz=w640`} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setBad(true)}/> : <I size={38}/>}</span>;
};

// The finished video of a task: paste its Drive link once and it plays right here
export const TaskVideo = ({ t, save, setT, kind = 'video', fixed }) => {
  const [edit, setEdit] = useState(false), [v, setV] = useState(''), [busy, setBusy] = useState(false), link = t.drive_link, word = kind === 'static' ? 'design' : 'video';
  // Is it shared? Asked once when the link is new or was still private
  const ask = async (say) => { try { const r = await api.post(`/tasks/${t.id}/look`, {}); if (r?.drive_open !== undefined) setT(o => o && o.drive_link === link ? { ...o, drive_open: r.drive_open } : o); if (say && r.drive_open === false) toast.error('Still private. In Drive: Share, then “Anyone with the link”.'); } catch { /* it only helps */ } };
  useEffect(() => { if (link && !fixed && !isPractice(link) && t.drive_open !== true) ask(false); }, [link]); // eslint-disable-line react-hooks/exhaustive-deps
  const put = async (x) => { setBusy(true); const ok = await save({ drive_link: x || null }); setBusy(false); if (ok) { setEdit(false); setV(''); if (x) toast.success(`The ${word} is on its card`); } };
  const paste = (e) => { const x = e.clipboardData.getData('text'); if (isDriveFile(x)) { e.preventDefault(); setV(x.trim()); put(x.trim()); } };
  return <section className="task-video" aria-label={kind === 'static' ? 'Finished design' : 'Finished video'}>
    <h4>{kind === 'static' ? <Image size={20}/> : <Film size={20}/>} Finished {word}</h4>
    {link && !edit && <><Player link={link} title={t.title}/>
      {!fixed && t.drive_open === false && <div className="drive-shut"><p><b>Only people with access can watch this.</b> In Google Drive press Share and choose “Anyone with the link”, so the client can see it too.</p><button type="button" className="btn btn-secondary btn-sm" onClick={() => ask(true)}>Check again</button></div>}
      <div className="picks wrap"><a className="pick" href={link} target="_blank" rel="noopener noreferrer">Open in Drive <ExternalLink size={16}/></a>{!fixed && <><button type="button" className="pick" onClick={() => setEdit(true)}>Change the link</button><button type="button" className="pick" disabled={busy} onClick={() => put(null)}>Take it off</button></>}</div></>}
    {(!link || edit) && <form onSubmit={e => { e.preventDefault(); if (v.trim()) put(v.trim()); }}><p>Upload it to Google Drive, press Share, then Copy link. Paste it here.</p>
      <div className={`link-in ${v.trim() ? 'is-dirty' : ''}`}><input className="form-input" type="url" inputMode="url" value={v} autoFocus={edit} onChange={e => setV(e.target.value)} onPaste={paste} placeholder="Google Drive link" aria-label="Google Drive link"/>{v.trim() ? <button className="btn btn-primary" disabled={busy}>Save</button> : edit && <button type="button" className="btn btn-secondary" onClick={() => setEdit(false)}>Cancel</button>}</div></form>}
  </section>;
};

// A small play button for a list; the video opens under its row
export const PlayButton = ({ title, open, onClick }) => <button type="button" className="play-dot" aria-expanded={open} aria-label={open ? `Close ${title}` : `Watch ${title}`} onClick={onClick}><Play size={16} fill="currentColor"/></button>;
