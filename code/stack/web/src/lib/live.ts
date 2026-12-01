import { useSyncExternalStore } from 'react'

/** Les adresses des médias d'une caméra quand la page n'est pas branchée à House API (la démo : des images fabriquées dans le navigateur, voir `demo/media.ts`). */
export interface LiveSources {
  live: (camera: string, hd: boolean, mobile: boolean) => string
  audio: (camera: string) => string
  /** Les adresses changent (la démo : une nouvelle vue 3D des caméras) : les directs se redessinent. `version` change à chaque fois. */
  subscribe?: (listener: () => void) => () => void
  version?: () => number
}

let sources: LiveSources | null = null

/** Remplace les adresses du direct et du son (la démo, avant le premier rendu) ; `null` : les vraies adresses de House API. */
export const setLiveSources = (next: LiveSources | null): void => {
  sources = next
}

/**
 * L'adresse du direct d'une caméra : le cookie de session ouvert par /auth autorise la balise <img>. `hd` : le 4K au lieu du léger.
 * `mobile` (écran de moins de 1024 px) : le flux dont la cadence se règle à part, dans House Sync.
 */
export const liveSrc = (camera: string, hd = false, mobile = false): string =>
  sources?.live(camera, hd, mobile) ??
  `/stream?camera=${encodeURIComponent(camera)}${hd ? '&quality=hd' : ''}${mobile ? '&screen=mobile' : ''}`

/** Le son d'une caméra (AAC en flux continu, relayé par House API) : un lecteur audio l'ouvre quand on le demande, jamais avant. */
const NO_SUBSCRIBE = () => () => undefined
const NO_VERSION = () => 0

/** Redessine le composant quand les adresses du direct changent (seulement dans la démo) ; à appeler avant `liveSrc`. */
export const useLiveSources = (): number => useSyncExternalStore(sources?.subscribe ?? NO_SUBSCRIBE, sources?.version ?? NO_VERSION, NO_VERSION)

export const audioSrc = (camera: string): string => sources?.audio(camera) ?? `/audio?camera=${encodeURIComponent(camera)}`
