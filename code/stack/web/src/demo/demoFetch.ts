import { setLiveSources } from '@/lib/live'
import { API_PREFIXES, createDemoState } from './data'
import { demoSources } from './media'
import { ROUTES, notFound } from './routes'

const methodOf = (input: RequestInfo | URL, init?: RequestInit): string => (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()

const urlOf = (input: RequestInfo | URL): URL => new URL(input instanceof Request ? input.url : String(input), window.location.href)

const bodyOf = (init?: RequestInit): Record<string, unknown> => {
  if (typeof init?.body !== 'string') return {}
  try {
    const parsed: unknown = JSON.parse(init.body)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const isApiPath = (path: string): boolean => API_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))

/**
 * Le `fetch` de la démo : toute requête vers un service de House API que les pages appellent est servie sur place, avec des données fictives gardées en mémoire (une seule mémoire pour toutes les pages et pour la vue 3D :
 * une lampe allumée dans la page Lumière s'allume aussi dans la scène, à la prochaine lecture de celle-ci) ; un service inconnu répond 404. Toute autre requête (météo, autre site, fichier) est refusée sur place,
 * comme un réseau coupé : rien ne sort de la page. `now` : l'horloge (secondes depuis 1970), pour les minuteurs.
 */
export const createDemoFetch = (now: () => number = () => Date.now() / 1000): typeof fetch => {
  const state = createDemoState(now())
  return async (input, init) => {
    const url = urlOf(input)
    if (url.origin !== window.location.origin || !isApiPath(url.pathname)) throw new TypeError('Failed to fetch (démo : aucune requête ne sort de la page)')
    const method = methodOf(input, init)
    const route = ROUTES.find((candidate) => candidate.method === method && candidate.pattern.test(url.pathname))
    const answer = route ? route.handle({ match: url.pathname.match(route.pattern) as RegExpMatchArray, url, body: bodyOf(init), state, now: now() }) : notFound()
    const body = answer.contentType ? String(answer.body) : JSON.stringify(answer.body)
    return new Response(body, { status: answer.status, headers: { 'Content-Type': answer.contentType ?? 'application/json', ...answer.headers } })
  }
}

/** Remplace le `fetch` de la page et les adresses de ses médias par ceux de la démo (avant le premier rendu). */
export const installDemo = (): void => {
  window.fetch = createDemoFetch()
  setLiveSources(demoSources)
}
