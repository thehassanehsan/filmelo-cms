import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/funnel-display'
import '@fontsource-variable/funnel-sans'
import './index.css'
import './phone.css'
import './glass.css'
import App from './App.jsx'
import { fillWithPhoneFrame, isSqueezed } from './lib/phone'

const root = document.getElementById('root')
if (isSqueezed()) fillWithPhoneFrame(root)
else createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Installable app: offline page, and keep the install prompt for the Get the app page
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
