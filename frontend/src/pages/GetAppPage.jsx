import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Download, Monitor, Smartphone } from '../lib/icons';

const APK = '/app/Filmelo.apk';

export const GetAppPage = () => {
  const [prompt, setPrompt] = useState(() => window.__installPrompt || null);
  useEffect(() => {
    const on = (e) => { e.preventDefault(); setPrompt(e); };
    window.addEventListener('beforeinstallprompt', on);
    return () => window.removeEventListener('beforeinstallprompt', on);
  }, []);
  const isApple = /iPhone|iPad/.test(navigator.userAgent);
  const cards = [
    <section className="card" key="android">
      <div className="stat-icon"><Smartphone size={20}/></div>
      <h2>Android</h2>
      {prompt ? <button className="btn btn-primary btn-lg" onClick={() => prompt.prompt()}><Download size={18}/> Install Filmelo</button>
        : <ol><li>Open this site in <b>Chrome</b>.</li><li>Tap the <b>⋮</b> menu at the top right.</li><li>Tap <b>Add to Home screen</b>, then <b>Install</b>.</li></ol>}
      <p>Then open it and tap <b>Turn on</b> for notifications.</p>
      <p><a href={APK} download="Filmelo.apk">The older app file</a> still works, but it can’t show notifications.</p>
    </section>,
    <section className="card" key="iphone">
      <div className="stat-icon"><Smartphone size={20}/></div>
      <h2>iPhone</h2>
      <p>Apple doesn’t allow app files from a website, so you add Filmelo to the Home Screen. It opens full screen like any other app.</p>
      <ol><li>Open this site in <b>Safari</b>.</li><li>Tap the <b>Share</b> button.</li><li>Choose <b>Add to Home Screen</b>, then <b>Add</b>.</li><li>Open it from the new icon and tap <b>Turn on</b> for notifications.</li></ol>
      <p>Already have the Filmelo icon from before 19 December? Remove it and add it again to get the new full-screen look.</p>
    </section>,
  ];
  return (
    <div className="get-app">
      <div className="scene" aria-hidden="true"/>
      <Link to="/" className="glass-btn"><ArrowLeft size={17}/> Back to Filmelo</Link>
      <h1>Filmelo in <span className="marker">your pocket.</span></h1>
      <div className="get-grid">{isApple ? cards.reverse() : cards}</div>
      {prompt && <button className="glass-btn" onClick={() => prompt.prompt()}><Monitor size={17}/> Install on this device</button>}
    </div>
  );
};
