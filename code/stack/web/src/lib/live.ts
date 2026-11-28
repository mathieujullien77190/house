/**
 * L'adresse du direct d'une caméra : le cookie de session ouvert par /auth autorise la balise <img>. `hd` : le 4K au lieu du léger.
 * `mobile` (écran de moins de 1024 px) : le flux dont la cadence se règle à part, dans House Sync.
 */
export const liveSrc = (camera: string, hd = false, mobile = false): string =>
  `/stream?camera=${encodeURIComponent(camera)}${hd ? '&quality=hd' : ''}${mobile ? '&screen=mobile' : ''}`

/** Une image fixe de la caméra (une requête courte, qui ne garde pas de connexion ouverte) ; `tick` change l'adresse pour que le navigateur la relise. */
export const stillSrc = (camera: string, tick: number): string => `/frame?camera=${encodeURIComponent(camera)}&t=${tick}`

/** Le son d'une caméra (AAC en flux continu, relayé par House API) : un lecteur audio l'ouvre quand on le demande, jamais avant. */
export const audioSrc = (camera: string): string => `/audio?camera=${encodeURIComponent(camera)}`
