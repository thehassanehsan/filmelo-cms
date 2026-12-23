import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/archivo/wdth-italic.css'
import '@fontsource-variable/funnel-sans'
import './index.css'
import './phone.css'
import './glass.css'
import './ink.css'
import './board.css'
import './alive.css'
import './feed.css'
import './tour.css'
import './places.css'
import './workdone.css'
import './play.css'
import './glance.css'
import App from './App.jsx'
import { fillWithPhoneFrame, isSqueezed } from './lib/phone'

const root = document.getElementById('root')
if (isSqueezed()) fillWithPhoneFrame(root)
else createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// A new version went out while this tab was open, so a page file is gone: load the new version, once
window.addEventListener('vite:preloadError', (e) => {
  let at = 0; try { at = Number(sessionStorage.getItem('fm_reload')) || 0; sessionStorage.setItem('fm_reload', Date.now()); } catch { return; }
  if (Date.now() - at > 20000) { e.preventDefault(); location.reload(); }
});

// Installable app: offline page, and keep the install prompt for the Get the app page
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
