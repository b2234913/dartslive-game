import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initPwaInstallListener } from './utils/pwa'

// Capture beforeinstallprompt immediately before React mounts so we never miss it
initPwaInstallListener()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  void navigator.serviceWorker
    .register('./sw.js', { scope: './' })
    .catch(() => {
      // Ignore service worker registration errors in unsupported contexts
    })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
