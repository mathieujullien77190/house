/** Le choix gardé sur l'appareil : `'1'` quand l'utilisateur a demandé la démo (bouton « Voir la démo » de l'écran de la clé, ou `?demo=1`). */
export const DEMO_KEY = 'house-demo'

/** Le dépôt du projet, lié depuis le bandeau de la démo. */
export const DEMO_REPO_URL = 'https://github.com/mathieujullien77190/house'

/** Vrai sur GitHub Pages (hôte en `github.io`) : la démo y est la seule version, il n'y a pas de vraie API. */
export const isGithubPages = (): boolean => window.location.hostname.endsWith('github.io')

/**
 * Le mode démo, choisi à l'exécution (le même code sert la vraie WebApp et la démo) : vrai sur GitHub Pages, quand `?demo=1` est dans l'adresse (le choix est alors gardé) ou quand `localStorage['house-demo']` vaut `'1'`.
 * Stockage refusé : faux (sauf sur GitHub Pages, qui n'en a pas besoin).
 */
export const isDemo = (): boolean => {
  if (isGithubPages()) return true
  try {
    if (new URLSearchParams(window.location.search).get('demo') === '1') localStorage.setItem(DEMO_KEY, '1')
    return localStorage.getItem(DEMO_KEY) === '1'
  } catch {
    return false
  }
}

/** « Voir la démo » : garde le choix puis recharge la page (la fausse API s'installe au chargement). */
export const enterDemo = (): void => {
  try {
    localStorage.setItem(DEMO_KEY, '1')
  } catch {
    // stockage refusé : la démo ne peut pas être gardée, la page se recharge telle quelle
  }
  window.location.reload()
}

/** « Quitter la démo » : oublie le choix (et le `?demo=1` de l'adresse) puis recharge la page sur la vraie API. */
export const exitDemo = (): void => {
  try {
    localStorage.removeItem(DEMO_KEY)
  } catch {
    // stockage refusé : rien à oublier
  }
  const url = new URL(window.location.href)
  url.searchParams.delete('demo')
  window.location.assign(url.toString())
}
