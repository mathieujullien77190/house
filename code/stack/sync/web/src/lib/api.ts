// Le client de House Sync : la session est un cookie posé par /login, envoyé tout seul par le navigateur.
import type { CameraSetting } from '@/components/SettingsSection'
import type { LanAccessKey, LanAccessSettings } from '@/components/LanAccess'
import type { SunsetLightsSettings } from '@/components/SunsetLights'
import type { IntrusionAlertState } from '@/types'
import type { ServoPatch, ServoSettings } from '@/components/ServosSettings'
import { NO_FILTER, filterQuery } from '@/lib/filter'
import type { AcEnergy, EnergyPoint, LivePoint, HeatingRun, RackEnergy, CameraEnergy, ClipGroup, Docker, Filter, FilteredPage, HeatingEnergy, HueBridge, TemperaturePoint, LampEnergy, MachineEnergy, NetworkInterface, Overview, Page, Row, Specs, System } from '@/types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const isLoginRequired = (error: unknown): boolean => error instanceof ApiError && error.status === 401

const request = async (path: string, init?: RequestInit): Promise<Response> => {
  const res = await fetch(path, init)
  if (res.status === 401) throw new ApiError(401, 'connexion requise')
  if (!res.ok) throw new ApiError(res.status, `${path} : HTTP ${res.status}`)
  return res
}

export const login = async (key: string): Promise<void> => {
  const res = await fetch('/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key }) })
  if (res.status === 401) throw new ApiError(401, 'clé refusée')
  if (!res.ok) throw new ApiError(res.status, `connexion : HTTP ${res.status}`)
}

export const logout = async (): Promise<void> => {
  await fetch('/logout', { method: 'POST' })
}

export const fetchSettings = async (): Promise<CameraSetting[]> => (await request('/api/settings')).json()

/** Enregistre un réglage d'une caméra (clips gardés, rythme des images) ; rend les réglages à jour. */
export const saveSetting = async (camera: string, patch: Partial<Omit<CameraSetting, 'camera'>>): Promise<CameraSetting> =>
  (await request('/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ camera, ...patch }) })).json()

/** Ce que la page invité du réseau permet (cinq interrupteurs, tout coupé par défaut) et son adresse sans la clé ; House API relit le document à chaque demande. */
export const fetchLanAccess = async (): Promise<LanAccessSettings> => (await request('/api/lan-access')).json()

export const saveLanAccess = async (patch: Partial<Record<LanAccessKey, boolean>>): Promise<LanAccessSettings> =>
  (await request('/api/lan-access', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })).json()

/** Le moment de la dernière intrusion non remise à zéro (fond rouge), et sa remise à zéro. */
export const fetchIntrusionAlert = async (): Promise<IntrusionAlertState> => (await request('/api/intrusion-alert')).json()

export const resetIntrusionAlert = async (): Promise<IntrusionAlertState> => (await request('/api/intrusion-alert/reset', { method: 'POST' })).json()

/** L'allumage des lampes au coucher du soleil : l'interrupteur, les lampes, le décalage et la prochaine heure prévue. */
export const fetchSunsetLights = async (): Promise<SunsetLightsSettings> => (await request('/api/sunset-lights')).json()

export const saveSunsetLights = async (enabled: boolean): Promise<SunsetLightsSettings> =>
  (await request('/api/sunset-lights', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ enabled }) })).json()

/** La configuration des servos des volets salon, PC et porte : l'adresse de l'ESP32 et les trois ordres (House API la relit à chaque ordre). */
export const fetchServos = async (): Promise<ServoSettings> => (await request('/api/servos')).json()

export const saveServos = async (patch: ServoPatch): Promise<ServoSettings> =>
  (await request('/api/servos', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })).json()

/** Joue la séquence d'un ordre (réglages enregistrés) vers l'ESP32 des servos : rend la main après le premier mouvement ; 502 si l'ESP32 ne répond pas. */
export const testServo = async (shutter: string, command: string, origin = false): Promise<void> => {
  await request('/api/servos/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ shutter, command, origin }) })
}

/** La vue d'ensemble : sans `full`, seulement la base (rapide, sans parcourir le disque backup) ; avec, aussi le disque (clips, images, place). */
export const fetchOverview = async (full = true): Promise<Overview> => (await request(full ? '/api/overview' : '/api/overview?part=database')).json()

export const fetchDocker = async (): Promise<Docker> => (await request('/api/docker')).json()

export const fetchSpecs = async (): Promise<Specs> => (await request('/api/specs')).json()

export const fetchHue = async (): Promise<HueBridge> => (await request('/api/hue')).json()

export const fetchNetwork = async (): Promise<NetworkInterface[]> => (await request('/api/network')).json()

export const fetchSystem = async (): Promise<System> => (await request('/api/system')).json()


export const fetchCameraEnergy = async (): Promise<CameraEnergy> => (await request('/api/camera-energy')).json()

export const fetchLampEnergy = async (): Promise<LampEnergy> => (await request('/api/lamp-energy')).json()
export const fetchTemperatures = async (days: number): Promise<TemperaturePoint[]> => ((await (await request(`/api/temperatures?days=${days}`)).json()) as { points: TemperaturePoint[] }).points
export const fetchHeatingEnergy = async (): Promise<HeatingEnergy> => (await request('/api/heating-energy')).json()
export const fetchMachineEnergy = async (): Promise<MachineEnergy> => (await request('/api/machine-energy')).json()
export const fetchAcEnergy = async (): Promise<AcEnergy> => (await request('/api/ac-energy')).json()
export const fetchEnergySeries = async (from: number, to: number): Promise<{ points: EnergyPoint[]; runs: HeatingRun[] }> => {
  const data = (await (await request(`/api/energy-series?from=${from}&to=${to}`)).json()) as { points: EnergyPoint[]; runs?: HeatingRun[] }
  return { points: data.points, runs: data.runs ?? [] }
}
export const fetchEnergyLive = async (): Promise<LivePoint[]> => ((await (await request('/api/energy-live')).json()) as { points: LivePoint[] }).points
export const fetchRackEnergy = async (): Promise<RackEnergy> => (await request('/api/rack-energy')).json()

/** La consommation mesurée du bureau, puis de la machine à laver. */
export const fetchDeskEnergy = async (): Promise<MachineEnergy> => (await request('/api/desk-energy')).json()
export const fetchTvEnergy = async (): Promise<MachineEnergy> => (await request('/api/tv-energy')).json()
export const fetchWasherEnergy = async (): Promise<MachineEnergy> => (await request('/api/washer-energy')).json()

export const fetchFridgeEnergy = async (): Promise<MachineEnergy> => (await request('/api/fridge-energy')).json()

export const fetchTable = async (name: string, page: number, size: number, filter: Filter = NO_FILTER): Promise<FilteredPage<Row>> =>
  (await request(`/api/table?name=${encodeURIComponent(name)}&page=${page}&size=${size}${filterQuery(filter)}`)).json()

/** Les clips du disque (`saved` : les sauvegardés ou les autres), avec les caméras qui en ont. */
export const fetchClips = async (page: number, size: number, saved: boolean, filter: Filter = NO_FILTER): Promise<FilteredPage<ClipGroup>> => {
  const result = (await request(`/api/clips?page=${page}&size=${size}&saved=${saved ? 1 : 0}${filterQuery(filter, 'camera')}`)).json() as Promise<Page<ClipGroup> & { cameras: string[] }>
  const { cameras, ...rest } = await result
  return { ...rest, options: cameras }
}

/** L'adresse d'un fichier du disque backup, servie par House Sync derrière la session. */
export const fileUrl = (path: string): string => `/files/${path}`
