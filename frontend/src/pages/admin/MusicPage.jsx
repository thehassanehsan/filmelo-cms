import { useEffect, useState } from 'react';
import { api, getToken, serverAt } from '../../utils/api';
import { ArrowDown, ArrowUp, MusicNotes, Play2, Trash2, Upload, Volume } from '../../lib/icons';
import { choose, loadMusic, tryMax, useMusic } from '../../lib/music';
import { EditField, SaveBar } from '../../components/EditField';
import { MusicRow } from '../../components/MusicBox';
import { Confirm, Spinner, plural, toast } from '../../components/ui';

const send = (f, title, on) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', `${serverAt}/music?title=${encodeURIComponent(title)}`); x.setRequestHeader('Authorization', `Bearer ${getToken()}`); x.setRequestHeader('Content-Type', 'application/octet-stream'); x.upload.onprogress = e => e.lengthComputable && on(e.loaded / e.total); x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch { /* not an answer we know */ } x.status < 300 ? ok(d) : no(new Error(d.error || (x.status === 413 ? 'That song is too big' : 'That didn’t upload. Please try again.'))); }; x.onerror = () => no(new Error('No connection. Check your internet and try again.')); x.send(f); });
const mb = (n) => `${Math.round(n / 1048576)} MB`;

// The loudest the music can ever be, for everyone. You hear it while you move it; it counts once saved.
const Master = ({ saved, onSaved }) => {
  const [v, setV] = useState(null), [busy, setBusy] = useState(false), now = v ?? Math.round(saved * 100), dirty = v !== null && v !== Math.round(saved * 100);
  useEffect(() => () => tryMax(null), []);
  const move = (n) => { setV(n); tryMax(n / 100); }, back = () => { setV(null); tryMax(null); };
  const save = async () => { setBusy(true); try { const r = await api.put('/music/level', { max: v / 100 }); onSaved(r.max); setV(null); tryMax(null); toast.success(`The music never goes above ${v}% now`); } catch (e) { toast.error(e.message); } finally { setBusy(false); } };
  return <section className={`card master ${dirty ? 'is-dirty' : ''}`} data-quiet><header><Volume size={28}/><div><h2>Master volume</h2><p>The loudest the music can be, for everyone. People can turn it down for themselves, never above this.</p></div><output>{now}%</output></header>
    <label className="music-vol"><input type="range" min="0" max="100" value={now} onChange={e => move(Number(e.target.value))} aria-label="Master volume" aria-valuetext={`${now}%`} style={{ '--v': `${now}%` }}/></label>
    {dirty && <SaveBar busy={busy} onSave={save} onCancel={back} label="Save for everyone"/>}</section>;
};

// Songs uploaded here play for everyone, wherever Filmelo is open
export const MusicPage = () => {
  const [d, setD] = useState(null), [up, setUp] = useState(null), [gone, setGone] = useState(null), [over, setOver] = useState(false), m = useMusic();
  const load = () => api.get('/music/all').then(setD).catch(e => toast.error(e.message)); useEffect(() => { load(); }, []);
  const add = async (files) => {
    const l = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|m4a|ogg|wav)$/i.test(f.name)); if (!l.length) return toast.error('Choose an MP3 file'); let n = 0;
    for (const [i, f] of l.entries()) { const title = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim(); if (d && f.size > d.each) { toast.error(`${title} is over ${mb(d.each)}`); continue; } setUp({ title, i, of: l.length, p: 0 }); try { await send(f, title, p => setUp(u => u && { ...u, p })); n++; } catch (e) { toast.error(e.message); } }
    setUp(null); await load(); loadMusic(); if (n) toast.success(`${plural(n, 'song')} added`);
  };
  const put = async (id, body) => { await api.put(`/music/${id}`, body); await load(); loadMusic(); }, go = (p) => p.catch(e => toast.error(e.message));
  if (!d) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return <div className="music-page">
    <Master saved={d.max} onSaved={max => setD(x => ({ ...x, max }))}/>
    <label className={`music-drop ${over ? 'over' : ''}`} onDragOver={e => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={e => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}>
      {up ? <><Spinner size="spinner-lg"/><b>Adding {up.title}</b><span>{up.of > 1 ? `${up.i + 1} of ${up.of}, ` : ''}{Math.round(up.p * 100)}%</span></> : <><Upload size={34}/><b>Add your songs</b><span>MP3, up to {mb(d.each)} each. Choose several at once, or drop them here.</span></>}
      <input type="file" accept="audio/*,.mp3,.m4a" multiple className="sr-only" disabled={!!up} onChange={e => { add(e.target.files); e.target.value = ''; }}/></label>
    <p className="quiet">These play for everyone, one after the other, on the sign-in page too. Use music you made or have the right to use. Anyone can pause it, skip, or turn it down for themselves.</p>
    {!d.tracks.length ? <div className="card"><p>No songs yet. Filmelo stays quiet until you add one.</p></div> : <>
      <div className="card"><MusicRow/></div>
      <div className="songs">{d.tracks.map((t, i) => <div key={t.id} className={`song ${t.is_on ? '' : 'off'} ${m.tracks[m.at]?.id === t.id ? 'now' : ''}`}>
        <button className="song-play" onClick={() => choose(t.id)} disabled={!t.is_on} aria-label={`Play ${t.title}`}>{m.playing && m.tracks[m.at]?.id === t.id ? <span className="music-bars"><i/><i/><i/></span> : <Play2 size={20}/>}</button>
        <EditField label="Song name" big required value={t.title} onSave={v => put(t.id, { title: v })}/>
        <button className="flip" role="switch" aria-checked={t.is_on} aria-label={`${t.title} plays on the site`} onClick={() => go(put(t.id, { is_on: !t.is_on }))}><i/></button>
        <span className="song-acts"><button onClick={() => go(put(t.id, { move: 'up' }))} disabled={!i} aria-label={`Move ${t.title} up`}><ArrowUp size={18}/></button><button onClick={() => go(put(t.id, { move: 'down' }))} disabled={i === d.tracks.length - 1} aria-label={`Move ${t.title} down`}><ArrowDown size={18}/></button><button onClick={() => setGone(t)} aria-label={`Remove ${t.title}`}><Trash2 size={18}/></button></span></div>)}</div>
      <p className="quiet"><MusicNotes size={16}/> {mb(d.used)} of {mb(d.room)} used</p></>}
    <Confirm open={!!gone} onClose={() => setGone(null)} title={`Remove ${gone?.title}?`} message="It stops playing for everyone. You can upload it again later." danger onConfirm={() => go(api.delete(`/music/${gone.id}`).then(load).then(loadMusic))}/>
  </div>;
};
