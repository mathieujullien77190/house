import { setLiveSources } from '@/lib/live'
import { API_PREFIXES, createDemoState } from './data'
import { demoSources, photoUrl } from './media'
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

/** Les seuls fichiers que la démo laisse charger : `demo/cameras/<caméra>.jpg`, sous la base de la page. */
const PHOTO_PATH = /^demo\/cameras\/[a-z0-9-]+\.jpg$/
const isPhotoPath = (path: string): boolean => path.startsWith(import.meta.env.BASE_URL) && PHOTO_PATH.test(path.slice(import.meta.env.BASE_URL.length))

const isApiPath = (path: string): boolean => API_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))

/**
 * Le `fetch` de la démo : toute requête vers un service de House API que les pages appellent est servie sur place, avec des données fictives gardées en mémoire (une seule mémoire pour toutes les pages et pour la vue 3D :
 * une lampe allumée dans la page Lumière s'allume aussi dans la scène, à la prochaine lecture de celle-ci) ; un service inconnu répond 404. Seules les huit photos de `demo/cameras/` (même origine) sont chargées, par `files` ;
 * toute autre requête (météo, autre site, autre fichier) est refusée sur place, comme un réseau coupé : rien ne sort de la page. `/snapshot` et `/frame` rendent la photo de la caméra, toujours la même.
 * `now` : l'horloge (secondes depuis 1970), pour les minuteurs. `files` : le vrai `fetch` de la page, pour ces photos.
 */
export const createDemoFetch = (now: () => number = () => Date.now() / 1000, files: typeof fetch = (input, init) => fetch(input, init)): typeof fetch => {
  const state = createDemoState(now())
  return async (input, init) => {
    const url = urlOf(input)
    if (url.origin === window.location.origin && isPhotoPath(url.pathname)) return files(url.pathname)
    if (url.origin !== window.location.origin || !isApiPath(url.pathname)) throw new TypeError('Failed to fetch (démo : aucune requête ne sort de la page)')
    const method = methodOf(input, init)
    const route = ROUTES.find((candidate) => candidate.method === method && candidate.pattern.test(url.pathname))
    const answer = route ? route.handle({ match: url.pathname.match(route.pattern) as RegExpMatchArray, url, body: bodyOf(init), state, now: now() }) : notFound()
    if (answer.photo) {
      const file = await files(photoUrl(answer.photo))
      return new Response(file.body, { status: file.status, headers: { 'Content-Type': 'image/jpeg', ...answer.headers } })
    }
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json', ...answer.headers } })
  }
}

/** Remplace le `fetch` de la page et les adresses de ses médias par ceux de la démo (avant le premier rendu). */
export const installDemo = (): void => {
  window.fetch = createDemoFetch(undefined, window.fetch.bind(window))
  setLiveSources(demoSources)
}
