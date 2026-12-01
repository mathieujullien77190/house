import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { watchRangeFill } from '@house/ui'
import App from '@/components/App'
import ChezMatou from '@/components/ChezMatou'
import './index.css'

watchRangeFill()

// Les notifications de mouvement ont été retirées (déc. 2026) : un appareil qui les avait activées oublie son service worker (`/sw.js`) et son choix.
try {
  localStorage.removeItem('house-notify')
} catch {
  // stockage refusé : rien à oublier
}
navigator.serviceWorker
  ?.getRegistrations()
  .then((registrations) => registrations.forEach((registration) => void registration.unregister()))
  .catch(() => undefined)

const start = async () => {
  // La démo (GitHub Pages) : un `fetch` local, avant le premier rendu ; un build normal n'en garde rien.
  if (import.meta.env.VITE_DEMO === '1') (await import('@/demo')).installDemo()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      {/* La page invité du réseau (`/chezmatou`) est la même application : elle seule s'affiche, sans la clé de la WebApp. */}
      {window.location.pathname === '/chezmatou' ? <ChezMatou /> : <App />}
    </StrictMode>,
  )
}

void start()
