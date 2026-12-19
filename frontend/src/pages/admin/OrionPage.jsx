import { useEffect, useState } from 'react';
import { api } from '../../utils/api';
import { Art } from '../../components/Art';
import { Confirm, Spinner, plural, timeAgo, toast } from '../../components/ui';

export const OrionPage = () => {
  const [s, setS] = useState(null), [off, setOff] = useState(false);
  useEffect(() => { const load = () => api.get('/orion/link').then(setS).catch(e => toast.error(e.message)); load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, []);
  const approve = async () => { try { setS(await api.post('/orion/link', { fingerprint: s.pending.fingerprint })); toast.success('ORION is connected. Brands arrive within 10 minutes.'); } catch (e) { toast.error(e.message); } };
  if (!s) return <div className="center-pad"><Spinner size="spinner-lg"/></div>;
  return (
    <div className="card orion-page"><Art id="knot" size={190}/>
      <div>{s.pending ? <><h2>{s.link ? 'A new sender wants to connect.' : 'ORION wants to connect.'}</h2><p>Check that ORION shows this same code, then approve it.</p><div className="code">{s.pending.code}</div><button className="btn btn-primary" onClick={approve}>The code matches, connect</button></>
        : s.link ? <><h2>ORION is connected.</h2><p>{s.link.last ? `${plural(s.link.brands, 'brand')} arrived ${timeAgo(s.link.last)}. New data comes every 10 minutes.` : 'Waiting for the first brands. They arrive within 10 minutes.'}{s.link.trelloAt ? ` ORION last read Trello ${timeAgo(s.link.trelloAt)}.` : ''}</p></>
        : <><h2>ORION isn’t connected yet.</h2><p>Once ORION’s update is live it asks to connect, and the request shows up here for you to approve.</p></>}
        <ul className="plain-list"><li>It only goes one way. Filmelo can’t open or change anything in ORION.</li><li>Every post that goes out is kept in Posted, with its day, caption and numbers.</li><li>Only brand work is sent: Trello progress, posting days, Instagram posts and ad totals.</li><li>Your team sees progress and posts. Ad money is for admins. Your ORION notes are only for you.</li></ul>
        {s.link && <button className="btn btn-secondary btn-sm" style={{ marginTop: '1.2rem' }} onClick={() => setOff(true)}>Disconnect</button>}</div>
      <Confirm open={off} onClose={() => setOff(false)} title="Disconnect ORION" message="New data stops arriving. Everything already here stays." onConfirm={async () => setS(await api.delete('/orion/link'))}/>
    </div>
  );
};
