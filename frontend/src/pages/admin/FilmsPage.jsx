import { useEffect, useState } from 'react';
import { api, getToken, serverAt } from '../../utils/api';
import { Trash2, Upload } from '../../lib/icons';
import { Confirm, Spinner, plural, toast } from '../../components/ui';

// Which opening film each kind of person sees, and making it (or the tutorial) play again for everyone
const WHO = [['client', 'Clients'], ['professional', 'Team members'], ['admin', 'Admins']];
const BUILT = [['team', 'Come on in'], ['clients', 'Filmelo promo']];
const src = (c) => BUILT.some(([k]) => k === c) ? `/intro/${c}.mp4` : `${serverAt}/films/${c}/file`;
const send = (f, title, on) => new Promise((ok, no) => { const x = new XMLHttpRequest(); x.open('POST', `${serverAt}/films?title=${encodeURIComponent(title)}`); x.setRequestHeader('Authorization', `Bearer ${getToken()}`); x.setRequestHeader('Content-Type', 'application/octet-stream'); x.upload.onprogress = e => e.lengthComputable && on(e.loaded / e.total); x.onload = () => { let d = {}; try { d = JSON.parse(x.responseText); } catch { /* not ours */ } x.status < 300 ? ok(d) : no(new Error(d.error || (x.status === 413 ? 'That video is too big. Keep it under 45 MB.' : 'That didn’t upload. Please try again.'))); }; x.onerror = () => no(new Error('No connection. Check your internet and try again.')); x.send(f); });

export const FilmsPage = () => {
  const [d, setD] = useState(null), [up, setUp] = useState(null), [gone, setGone] = useState(null), [busy, setBusy] = useState('');
  useEffect(() => { api.get('/films').then(setD).catch(e => toast.error(e.message)); }, []);
  const pick = (role, film) => api.put('/films/for', { role, film }).then(r => { setD(r); toast.success('Saved'); }).catch(e => toast.error(e.message));
  const again = async (role, what, label) => { setBusy(role + what); try { const r = await api.put('/films/next', { role, [what]: true }); toast.success(`${label} plays for ${plural(r.changed, 'person', 'people')} next time they open Filmelo`); } catch (e) { toast.error(e.message); } finally { setBusy(''); } };
  const add = async (f) => { if (!f) return; const title = f.name.replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim(); setUp(0); try { setD(await send(f, title, setUp)); toast.success('Film added'); } catch (e) { toast.error(e.message); } finally { setUp(null); } };
  if (!d) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  const all = [...BUILT, ...d.films.map(f => [f.id, f.title])];
  return <div className="films-page">
    <p className="quiet">Everyone sees their film the first time they open Filmelo, then the tutorial. To show them again, switch them back on here for everyone, or for one person from their page under Team → Activity.</p>
    {WHO.map(([role, label]) => { const c = d.for[role]; return <section key={role} className="card film-role"><h2>{label}</h2>
      <label className="form-label">Their film<select className="form-select" value={c} onChange={e => pick(role, e.target.value)}>{all.map(([k, t]) => <option key={k} value={k}>{t}</option>)}<option value="none">No film</option></select></label>
      {c !== 'none' && <video key={c} className="film-peek" src={src(c)} poster={BUILT.some(([k]) => k === c) ? `/intro/${c}.jpg` : undefined} controls playsInline preload="none"/>}
      <div className="film-again"><button className="btn btn-secondary" disabled={!!busy || c === 'none'} onClick={() => again(role, 'film', 'The film')}>{busy === `${role}film` ? <Spinner/> : 'Play the film again for all'}</button><button className="btn btn-secondary" disabled={!!busy} onClick={() => again(role, 'tour', 'The tutorial')}>{busy === `${role}tour` ? <Spinner/> : 'Start the tutorial again for all'}</button></div>
    </section>; })}
    <section className="card"><h2>Your own films</h2>{d.films.map(f => <div key={f.id} className="song"><b className="film-name">{f.title}</b><span className="quiet">{Math.round(f.size / 1048576)} MB</span><button className="btn btn-secondary btn-sm" onClick={() => setGone(f)} aria-label={`Remove ${f.title}`}><Trash2 size={16}/></button></div>)}
      <label className="music-drop">{up !== null ? <><Spinner size="spinner-lg"/><b>Adding the film</b><span>{Math.round(up * 100)}%</span></> : <><Upload size={30}/><b>Add a film</b><span>MP4, up to 45 MB. Wide (16:9) looks best.</span></>}<input type="file" accept="video/mp4,video/webm" className="sr-only" disabled={up !== null} onChange={e => { add(e.target.files[0]); e.target.value = ''; }}/></label></section>
    <Confirm open={!!gone} onClose={() => setGone(null)} title={`Remove ${gone?.title}?`} message="Anyone who had it gets the film Filmelo came with." danger onConfirm={() => api.delete(`/films/${gone.id}`).then(setD).catch(e => toast.error(e.message))}/>
  </div>;
};
