// Le client de House API : chaque appel porte la clé dans l'en-tête X-House-Key.
// La clé n'est jamais dans le code : elle vient de l'utilisateur, la saisie ouvre une session par cookie (voir /auth).
import type { ZonePoint } from '@house/ui'
import type { GuestLanLink } from '@/components/GuestPanel'
import type { NightClubState, WifiGuardState, IntrusionState, CarAbsenceState, AbsenceState, AntiTheftState, MotionIntrusionState, VacationState, AlarmsState, AcOutdoorRule, AcSchedule, ClaudeAutomations, AiState, RecapRating, AcPatch, AcUnit, BoxGuests, BoxState, GuestWifi, CameraMarker, CameraPower, CastState, CameraRow, CameraZoom, EventRow, HeatingSettingsBody, HeatingStatus, Spotlight, HueAutomation, HueRoom, HueSensor, HueState, DeskState, FridgeState, PlugState, ShutterAuto, ShutterCommand, ShutterInfo, ShuttersState, ZigbeeState } from '@/types'

export const KEY_STORAGE = 'house-key'
const KEY_HEADER = 'X-House-Key'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const isKeyRefused = (error: unknown): boolean => error instanceof ApiError && error.status === 401

const request = async (key: string, path: string): Promise<Response> => {
  const res = await fetch(path, { headers: { [KEY_HEADER]: key } })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `${path} : HTTP ${res.status}`)
  return res
}

/** L'adresse de la page invité du réseau (« Chez Matou », clé comprise : la seule route qui rend LAN_KEY) et l'état de ses interrupteurs (House Sync les écrit). */
export const fetchGuestLan = async (key: string): Promise<GuestLanLink> => (await request(key, '/guest-lan/link')).json()
export const checkKey = (key: string): Promise<Response> => request(key, '/auth')
export const fetchLive = async (key: string): Promise<CameraRow[]> => (await request(key, '/direct')).json()
/** Les 200 derniers événements ; avec une fenêtre (secondes), ceux d'une caméra qui la touchent (1000 au plus). */
export interface EventsWindow {
  camera: string
  from?: number
  to?: number
  limit?: number
}
export const fetchEvents = async (key: string, window?: EventsWindow): Promise<EventRow[]> => {
  const query = new URLSearchParams()
  if (window) {
    query.set('camera', window.camera)
    if (window.from !== undefined) query.set('from', String(Math.floor(window.from)))
    if (window.to !== undefined) query.set('to', String(Math.ceil(window.to)))
    if (window.limit !== undefined) query.set('limit', String(window.limit))
  }
  return (await request(key, query.size > 0 ? `/events?${query.toString()}` : '/events')).json()
}
/** Sauvegarde (à garder pour toujours) ou libère le clip d'un événement. */
export const setClipSaved = async (key: string, id: string, saved: boolean): Promise<void> => {
  const res = await fetch(`/clips/${encodeURIComponent(id)}/saved`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ saved }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/clips : HTTP ${res.status}`)
}
/** Marque un clip lu (ou non lu) pour tous les appareils. */
export const setClipRead = async (key: string, id: string, read: boolean): Promise<void> => {
  const res = await fetch(`/clips/${encodeURIComponent(id)}/read`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ read }),
  })
  if (!res.ok) throw new ApiError(res.status, await res.text())
}
/** Pose le nom d'un clip sauvegardé (vide : le retire) ; rend le nom tel que l'API l'a gardé (nettoyé, vide s'il est retiré). */
export const setClipName = async (key: string, id: string, name: string): Promise<string> => {
  const res = await fetch(`/clips/${encodeURIComponent(id)}/name`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/clips : HTTP ${res.status}`)
  return ((await res.json()) as { name: string }).name
}
/** Les clips sauvegardés (à garder pour toujours), les plus récents d'abord. */
export const fetchSavedEvents = async (key: string): Promise<EventRow[]> => (await request(key, '/events?saved=1')).json()
export const fetchPower = async (key: string): Promise<CameraPower[]> => (await request(key, '/poe')).json()

/** Allume (on) ou éteint une caméra : House API coupe ou rend le PoE de son port sur le switch. */
export const setCameraPower = async (key: string, camera: string, on: boolean): Promise<CameraPower> => {
  const res = await fetch(`/poe/${encodeURIComponent(camera)}`, {
    method: 'POST',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ on }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/poe : HTTP ${res.status}`)
  return res.json()
}

/** Le zoom optique d'une caméra : position et plage (404 si la caméra n'a pas d'objectif motorisé, 502 si elle ne répond pas). */
export const fetchCameraZoom = async (key: string, camera: string): Promise<CameraZoom> => (await request(key, `/cameras/${encodeURIComponent(camera)}/zoom`)).json()

/** Règle la position du zoom optique (entière, ramenée dans la plage par l'API) ; l'objectif met quelques secondes à bouger. */
export const setCameraZoom = async (key: string, camera: string, pos: number): Promise<CameraZoom> => {
  const res = await fetch(`/cameras/${encodeURIComponent(camera)}/zoom`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ pos }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/cameras/zoom : HTTP ${res.status}`)
  return res.json()
}

/** L'état de la prise connectée (503 sans prise configurée, 502 si elle ne répond pas). */
export const fetchPlug = async (key: string): Promise<PlugState> => (await request(key, '/plug')).json()

/** La mesure de la prise du bureau (lecture seule ; 503 sans prise configurée, 502 si elle ne répond pas). */
export const fetchDesk = async (key: string): Promise<DeskState> => (await request(key, '/desk')).json()

/** La mesure de la prise du frigo (lecture seule ; 503 sans prise configurée, 502 si elle ne répond pas). */
export const fetchFridge = async (key: string): Promise<FridgeState> => (await request(key, '/fridge')).json()
/** Allume ou éteint la prise du frigo (bouton « Frigo » du groupe Vacances) : éteinte, le frigo ne refroidit plus. */
export const setFridge = async (key: string, on: boolean): Promise<FridgeState> => (await putJson(key, '/fridge', { on })).json()

/** Allume (on) ou éteint la prise connectée ; avec `minutes`, l'allume pour ce temps puis elle s'éteint toute seule. */
export const setPlug = async (key: string, on: boolean, minutes?: number, offOnMotion = false): Promise<PlugState> => {
  const res = await fetch('/plug', {
    method: 'POST',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ on, ...(minutes === undefined ? {} : { minutes }), ...(offOnMotion ? { offOnMotion } : {}) }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/plug : HTTP ${res.status}`)
  return res.json()
}

/** Les climatisations Mitsubishi et leur état (503 si aucune n'est configurée). */
export const fetchAc = async (key: string): Promise<AcUnit[]> => ((await (await request(key, '/ac')).json()) as { units: AcUnit[] }).units

/** Change une climatisation (allumer, mode, consigne, ventilateur) ; rend l'unité avec le changement appliqué. 502 si le module ne répond pas. */
export const setAc = async (key: string, id: string, patch: AcPatch): Promise<AcUnit> => {
  const res = await fetch(`/ac/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/ac : HTTP ${res.status}`)
  return res.json()
}

/** L'état de la Freebox (ligne, WiFi, appareils) ; `configured: false` sans jeton côté API. */
export const fetchBox = async (key: string): Promise<BoxState> => (await request(key, '/box')).json()

/** Allume ou coupe le WiFi de la box ; rend le nouvel état. 502 si la box ne répond pas ou refuse. */
export const setBoxWifi = async (key: string, enabled: boolean): Promise<{ enabled: boolean }> => {
  const res = await fetch('/box/wifi', {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ enabled }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/box/wifi : HTTP ${res.status}`)
  return res.json()
}

/** Les invités de la box, leurs dernières connexions et leur exclusion du WiFi (503 sans box configurée). */
export const fetchBoxGuests = async (key: string, limit = 100): Promise<BoxGuests> => (await request(key, `/box/guests?limit=${limit}`)).json()

/** Exclut un invité du WiFi de la box (liste noire par MAC) ou le réadmet. 409 : la box est en liste blanche ; 502 : box muette ou droit refusé. */
export const setBoxExcluded = async (key: string, mac: string, excluded: boolean): Promise<void> => {
  const res = await fetch(`/box/guests/${encodeURIComponent(mac)}/exclude`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ excluded }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/box/guests : HTTP ${res.status}`)
}

/** Le WiFi invité de la box avec son mot de passe, lu à la demande (404 sans clé invité, 502 si la box ne répond pas). */
export const fetchGuestWifi = async (key: string): Promise<GuestWifi> => (await request(key, '/box/guest-wifi')).json()

/** Les volets roulants et leur dernier ordre (503 si aucun volet n'est configuré). */
export const fetchShutters = async (key: string): Promise<ShuttersState> => (await request(key, '/shutters')).json()

/** Envoie un ordre (monter, descendre, stop) à un volet ; 502 si l'ESP32 ne répond pas. */
export const sendShutter = async (key: string, id: string, command: ShutterCommand): Promise<ShutterInfo> => {
  const res = await fetch(`/shutters/${encodeURIComponent(id)}`, {
    method: 'POST',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ command }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/shutters : HTTP ${res.status}`)
  return res.json()
}

/** « Fermer à moitié » : le volet monte à fond puis redescend de moitié (l'API fait l'attente) ; rend le volet, en cours. */
export const closeShutterHalf = async (key: string, id: string): Promise<ShutterInfo> => {
  const res = await fetch(`/shutters/${encodeURIComponent(id)}/half`, { method: 'POST', headers: { [KEY_HEADER]: key } })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/shutters : HTTP ${res.status}`)
  return res.json()
}

/** Change une option de l'action automatique d'un volet (`open` : ouvrir au lever du soleil, `close` : fermer à son coucher) ; 404 si le volet n'en a pas. */
export const setShutterAuto = async (key: string, id: string, patch: Partial<ShutterAuto>): Promise<void> => {
  const res = await fetch(`/shutters/${encodeURIComponent(id)}/auto`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/shutters : HTTP ${res.status}`)
}

/** Le projecteur des caméras qui en ont un (liste vide sans caméra configurée). */
export const fetchSpotlights = async (key: string): Promise<Spotlight[]> => (await request(key, '/spotlights')).json()

/** Allume ou éteint le projecteur d'une caméra ; rend son nouvel état. */
export const setSpotlight = async (key: string, camera: string, on: boolean): Promise<Spotlight> => {
  const res = await fetch(`/spotlights/${encodeURIComponent(camera)}`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ on }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/spotlights : HTTP ${res.status}`)
  return res.json()
}

/** La télé : ce qui y est diffusé (503 si elle n'est pas configurée). */
export const fetchCast = async (key: string): Promise<CastState> => (await request(key, '/cast')).json()

const orderCast = async (key: string, path: string, method: string): Promise<CastState> => {
  const res = await fetch(path, { method, headers: { [KEY_HEADER]: key } })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/cast : HTTP ${res.status}`)
  return res.json()
}

/** Met le direct d'une caméra sur la télé. */
export const startCast = (key: string, camera: string): Promise<CastState> => orderCast(key, `/cast/${encodeURIComponent(camera)}`, 'POST')

/** Arrête la diffusion sur la télé. */
export const stopCast = (key: string): Promise<CastState> => orderCast(key, '/cast', 'DELETE')

/** Les réglages du chauffage automatique et l'état de la règle (503 sans prise ou sans pont Hue). */
export const fetchHeating = async (key: string): Promise<HeatingStatus> => (await request(key, '/plug/heating')).json()

/** Les dernières activations du chauffage, la plus récente d'abord (503 sans prise). */

/** Change les réglages du chauffage automatique (une valeur absente garde l'ancienne) ; en cas de refus (400), l'erreur porte le texte de l'API. */
export const saveHeating = async (key: string, body: HeatingSettingsBody): Promise<HeatingStatus> => {
  const res = await fetch('/plug/heating', {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) {
    const detail = (await res.json().catch(() => null)) as { error?: unknown } | null
    throw new ApiError(res.status, typeof detail?.error === 'string' ? detail.error : `/plug/heating : HTTP ${res.status}`)
  }
  return res.json()
}

/** Les pièces du pont Hue et leurs lampes (503 sans pont configuré). */
export const fetchLights = async (key: string): Promise<HueRoom[]> => (await request(key, '/hue')).json()

/** Allume, éteint ou règle une pièce (rooms) ou une lampe (lights) ; rend les pièces à jour. */
export const setHue = async (key: string, kind: 'rooms' | 'lights', id: string, state: HueState): Promise<HueRoom[]> => {
  const res = await fetch(`/hue/${kind}/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify(state),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/hue : HTTP ${res.status}`)
  return res.json()
}

/** Les règles d'automatisation du pont, en phrases (503 sans pont configuré). */
export const fetchAutomations = async (key: string): Promise<HueAutomation[]> => (await request(key, '/hue/automations')).json()

/** Les détecteurs de mouvement du pont, avec leur température et leur luminosité (503 sans pont configuré). */
export const fetchSensors = async (key: string): Promise<HueSensor[]> => (await request(key, '/hue/sensors')).json()

/** Les positions des ampoules sur le plan, gardées par l'API (503 sans pont configuré). */
export const fetchLampPositions = async (key: string): Promise<Record<string, { x: number; y: number }>> =>
  (await request(key, '/hue/positions')).json()

/** Les instants (secondes) où House Sync a gardé une image de cette caméra, entre from et to. */
export const fetchSnapshotTimes = async (key: string, camera: string, from: number, to: number): Promise<number[]> =>
  (await request(key, `/snapshots?camera=${encodeURIComponent(camera)}&from=${Math.floor(from)}&to=${Math.ceil(to)}`)).json()

/** L'image la plus proche d'un instant, avec son instant exact et son code permanent (lettres ; vide si l'API n'en donne pas) ; 404 s’il n’y en a pas à cinq minutes près. */
export const fetchSnapshot = async (key: string, camera: string, at: number): Promise<{ blob: Blob; takenAt: number | null; code: string }> => {
  const res = await request(key, `/snapshot?camera=${encodeURIComponent(camera)}&at=${Math.floor(at)}`)
  const takenAt = Number(res.headers.get('X-Snapshot-At'))
  return { blob: await res.blob(), takenAt: Number.isFinite(takenAt) && takenAt > 0 ? takenAt : null, code: res.headers.get('X-Snapshot-Code') ?? '' }
}

/**
 * Les versions précédentes gardaient la clé dans l'onglet. Elle n'est plus gardée nulle part : la session est un
 * cookie signé (HttpOnly, 30 jours) posé par /auth, que le navigateur renvoie tout seul.
 */
export const clearStoredKey = (): void => {
  try {
    sessionStorage.removeItem(KEY_STORAGE)
  } catch {
    // Stockage indisponible (navigation privée) : rien à effacer.
  }
}

/** Les zones de surveillance du mouvement : un polygone par caméra qui en a une (parts de l'image, de 0 à 1) ; une caméra sans entrée est surveillée sur toute l'image. */
export const fetchZones = async (key: string): Promise<Record<string, ZonePoint[]>> => (await request(key, '/zones')).json()
/** Fixe la zone de surveillance d'une caméra (un polygone), ou la retire (null : toute l'image). */
export const putZone = async (key: string, camera: string, points: ZonePoint[] | null): Promise<void> => {
  const res = await fetch(`/zones/${encodeURIComponent(camera)}`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ points }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/zones : HTTP ${res.status}`)
}

/** Les repères de caméras : pour chaque caméra, la place de l'icône de caméra de chacune des autres sur son image (parts de l'image, de 0 à 1) ; une caméra sans entrée a les places de départ. */
export const fetchMarkers = async (key: string): Promise<Record<string, CameraMarker[]>> => (await request(key, '/markers')).json()
/** Fixe les repères d'une caméra, ou les remet à leur place de départ (null). */
export const putMarkers = async (key: string, camera: string, markers: CameraMarker[] | null): Promise<void> => {
  const res = await fetch(`/markers/${encodeURIComponent(camera)}`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ markers }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/markers : HTTP ${res.status}`)
}

/** L'extinction en douceur d'une lampe (la luminosité descend au minimum en 15 minutes, puis elle s'éteint) : en cours ou non, et quand elle finit (secondes depuis 1970). */
export interface FadeState {
  fading: boolean
  ends_at: number | null
  /** Quand la luminosité a commencé à descendre (secondes depuis 1970) et la durée de la descente (secondes) : la luminosité affichée en découle. */
  started_at?: number | null
  duration_seconds?: number | null
  /** La luminosité (1 à 254) d'avant l'extinction, point de départ de la descente. */
  from_bri?: number | null
}
export const fetchFade = async (key: string, lampId: string): Promise<FadeState> => (await request(key, `/hue/lights/${encodeURIComponent(lampId)}/fade`)).json()
const fadeCall = async (key: string, lampId: string, method: 'POST' | 'DELETE'): Promise<FadeState> => {
  const res = await fetch(`/hue/lights/${encodeURIComponent(lampId)}/fade`, {
    method,
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify({ minutes: 15 }) : undefined,
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/hue/lights/${lampId}/fade : HTTP ${res.status}`)
  return res.json()
}
export const startFade = (key: string, lampId: string): Promise<FadeState> => fadeCall(key, lampId, 'POST')
export const cancelFade = (key: string, lampId: string): Promise<FadeState> => fadeCall(key, lampId, 'DELETE')

/** L'enregistrement d'un clip lancé à la main sur une caméra (il s'arrête seul au bout de 3 minutes ; le clip est sauvegardé d'office). */
export interface RecordingState {
  recording: boolean
  id: string | null
  started_at: number | null
}
export const fetchRecording = async (key: string, camera: string): Promise<RecordingState> =>
  (await request(key, `/record/${encodeURIComponent(camera)}`)).json()
/** Les contours du mouvement d'un clip : pour chaque instant (secondes depuis le début du clip), des polygones de points [x, y] en parts de l'image (0 à 1). */
export interface ClipShapes {
  /** Le type du mouvement (étiquette calculée 1 min environ après la fin) : `rain`, `foliage` ou `motion` ; absent sur les clips avant ce calcul. */
  type?: 'rain' | 'foliage' | 'motion'
  /** Troisième élément : le type de chaque zone, dans le même ordre (`rain`, `foliage` ou `motion`). */
  frames: [number, [number, number][][], ('rain' | 'foliage' | 'motion')[]?][]
}
export const fetchClipShapes = async (key: string, path: string): Promise<ClipShapes> => (await request(key, path)).json()
const recordingCall = async (key: string, camera: string, method: 'POST' | 'DELETE'): Promise<void> => {
  const res = await fetch(`/record/${encodeURIComponent(camera)}`, { method, headers: { [KEY_HEADER]: key } })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/record : HTTP ${res.status}`)
}
export const startRecording = (key: string, camera: string): Promise<void> => recordingCall(key, camera, 'POST')
export const stopRecording = (key: string, camera: string): Promise<void> => recordingCall(key, camera, 'DELETE')

/** La conversation de l'onglet IA avec le Claude du mini PC. */
export const fetchAi = async (key: string): Promise<AiState> => (await request(key, '/ai')).json()
const postAi = async (key: string, path: string, body?: unknown): Promise<AiState> => {
  const res = await fetch(path, {
    method: 'POST',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `${path} : HTTP ${res.status}`)
  return res.json()
}
/** Pose une question (409 si une autre n'est pas encore répondue). */
export const askAi = (key: string, text: string): Promise<AiState> => postAi(key, '/ai', { text })
/** Abandonne la question en cours. */
export const cancelAi = (key: string): Promise<AiState> => postAi(key, '/ai/cancel')
/** Le chat de Claude est vu : la pastille des non lus repart de zéro sur tous les appareils ; rend `seenAt` (secondes depuis 1970). */
export const markAiSeen = async (key: string): Promise<number> => ((await (await putJson(key, '/ai/seen', {})).json()) as { seenAt: number }).seenAt
/** Note un point d'un récap (null : retire la note). */
export const rateRecapPoint = async (key: string, recap: string, point: string, rating: RecapRating | null): Promise<void> => {
  const res = await fetch(`/recaps/${encodeURIComponent(recap)}/points/${encodeURIComponent(point)}`, {
    method: 'PUT',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ rating }),
  })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/recaps : HTTP ${res.status}`)
}

const putJson = async (key: string, path: string, body: unknown): Promise<Response> => {
  const res = await fetch(path, { method: 'PUT', headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `${path} : HTTP ${res.status}`)
  return res
}
/** Active ou coupe une règle du pont Hue (onglet Automatisations). */
export const setHueAutomation = async (key: string, id: string, enabled: boolean): Promise<void> => {
  await putJson(key, `/hue/automations/${encodeURIComponent(id)}`, { enabled })
}
/** Éteint toutes les lampes allumées sauf celles de la volière ; rend le nombre éteintes et celles sans réponse. */
export const lightsOffAll = async (key: string): Promise<{ off: number; failed: number }> => (await fetch('/hue/lights/off', { method: 'POST', headers: { [KEY_HEADER]: key } }).then((res) => {
    if (!res.ok) throw new ApiError(res.status, `/hue/lights/off : HTTP ${res.status}`)
    return res
  })).json()
/** L'absence : « Je pars » éteint les lumières et clims allumées, « Je reviens » les remet. */
export const fetchAbsence = async (key: string): Promise<AbsenceState> => (await request(key, '/absence')).json()
export const setAbsence = async (key: string, away: boolean): Promise<AbsenceState> => (await putJson(key, '/absence', { away })).json()
/** Le moment de la dernière intrusion non remise à zéro (secondes), ou null : colore le fond des pages en rouge. */
export const fetchIntrusionAlert = async (key: string): Promise<{ since: number | null }> => (await request(key, '/intrusion/alert')).json()
/** Le bouton Intrusion : alarme sur l'enceinte et lampes allumées à fond, en rouge pour celles en couleur (sauf la volière) ; false arrête et remet les lampes. */
export const fetchIntrusion = async (key: string): Promise<IntrusionState> => (await request(key, '/intrusion')).json()
export const setIntrusion = async (key: string, active: boolean): Promise<IntrusionState> => (await putJson(key, '/intrusion', { active })).json()
/** Départ et retour en voiture : « Je pars » quand la voiture quitte l'allée de la caméra du portail, « Je reviens » quand elle revient. */
export const fetchCarAbsence = async (key: string): Promise<CarAbsenceState> => (await request(key, '/absence/car')).json()
export const setCarAbsence = async (key: string, enabled: boolean): Promise<CarAbsenceState> => (await putJson(key, '/absence/car', { enabled })).json()
/** « Night club » : la lampe de dehors en rose. */
export const fetchNightClub = async (key: string): Promise<NightClubState> => (await request(key, '/nightclub')).json()
export const setNightClub = async (key: string, enabled: boolean): Promise<NightClubState> => (await putJson(key, '/nightclub', { enabled })).json()
/** L'anti-voleur : présence simulée par des lumières à heures de soleil. */
export const fetchAntiTheft = async (key: string): Promise<AntiTheftState> => (await request(key, '/anti-theft')).json()
export const fetchMotionIntrusion = async (key: string): Promise<MotionIntrusionState> => (await request(key, '/intrusion/detection')).json()
export const setMotionIntrusion = async (key: string, enabled: boolean, siren?: boolean): Promise<MotionIntrusionState> => (await putJson(key, '/intrusion/detection', { enabled, siren })).json()
export const setAntiTheft = async (key: string, enabled: boolean): Promise<AntiTheftState> => (await putJson(key, '/anti-theft', { enabled })).json()
/** « Bloquer les nouveaux appareils » : ils sont exclus du WiFi. */
export const fetchWifiGuard = async (key: string): Promise<WifiGuardState> => (await request(key, '/box/guest-only')).json()
export const setWifiGuard = async (key: string, enabled: boolean): Promise<WifiGuardState> => (await putJson(key, '/box/guest-only', { enabled })).json()
/** Le mode vacances : éteint clims et lumières, ferme les volets, coupe leurs automatisations (jamais ce qui touche la volière). */
export const fetchVacation = async (key: string): Promise<VacationState> => (await request(key, '/vacation')).json()
export const setVacation = async (key: string, enabled: boolean): Promise<VacationState> => (await putJson(key, '/vacation', { enabled })).json()
/** Les clims programmées (les chambres de 8 h à 10 h par défaut). */
export const fetchAcSchedule = async (key: string): Promise<AcSchedule> => (await request(key, '/ac/schedule')).json()
export const setAcSchedule = async (key: string, enabled: boolean): Promise<AcSchedule> => (await putJson(key, '/ac/schedule', { enabled })).json()
/** La règle de la clim du salon selon la température du dehors (503 sans clim « salon »). */
export const fetchAcOutdoorRule = async (key: string): Promise<AcOutdoorRule> => (await request(key, '/ac/outdoor-rule')).json()
export const setAcOutdoorRule = async (key: string, enabled: boolean): Promise<void> => {
  await putJson(key, '/ac/outdoor-rule', { enabled })
}
/** Les alarmes de l'enceinte Google Home : le planning (`PUT` : seulement les créneaux donnés, null pour couper) et l'essai (`POST`/`DELETE /alarms/ring`). */
export const fetchAlarms = async (key: string): Promise<AlarmsState> => (await request(key, '/alarms')).json()
export const saveAlarms = async (key: string, slots: Record<string, number | null>): Promise<AlarmsState> => (await putJson(key, '/alarms', { slots })).json()
export const ringAlarm = async (key: string, sound: number): Promise<AlarmsState> => {
  // L'enceinte a 15 s pour répondre : au-delà, la page ne reste pas bloquée.
  const res = await fetch('/alarms/ring', { method: 'POST', headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' }, body: JSON.stringify({ sound }), signal: AbortSignal.timeout(20_000) })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/alarms/ring : HTTP ${res.status}`)
  return res.json()
}
export const stopAlarm = async (key: string): Promise<AlarmsState> => {
  const res = await fetch('/alarms/ring', { method: 'DELETE', headers: { [KEY_HEADER]: key }, signal: AbortSignal.timeout(20_000) })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `/alarms/ring : HTTP ${res.status}`)
  return res.json()
}
/** Les automatismes de Claude (récaps, alertes des caméras). */
export const fetchClaudeAutomations = async (key: string): Promise<ClaudeAutomations> => (await request(key, '/ai/automations')).json()
export const setClaudeAutomations = async (key: string, patch: Partial<ClaudeAutomations>): Promise<ClaudeAutomations> => (await putJson(key, '/ai/automations', patch)).json()

/** Un câble dessiné dans la vue 3D de Home : son identifiant et ses sommets (x, y, z en mètres, repère de la scène). */
export interface Cable {
  id: string
  points: [number, number, number][]
}
/** Les câbles de la vue 3D. */
export const fetchCables = async (key: string): Promise<Cable[]> => ((await (await request(key, '/cables')).json()) as { cables: Cable[] }).cables

export const fetchZigbee = async (key: string): Promise<ZigbeeState> => (await request(key, '/zigbee')).json()
/** Associe le prochain capteur à l'emplacement, ou annule (`null`). */
export const pairOpening = async (key: string, id: string | null): Promise<ZigbeeState> => {
  const res = await fetch('/zigbee/pair', {
    method: id === null ? 'DELETE' : 'POST',
    headers: { [KEY_HEADER]: key, 'Content-Type': 'application/json' },
    body: id === null ? undefined : JSON.stringify({ id }),
  })
  if (!res.ok) throw new ApiError(res.status, `/zigbee/pair : HTTP ${res.status}`)
  return res.json()
}
