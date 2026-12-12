// La consommation que montre la page de House Sync : la puissance du processeur (fichier écrit sur l'hôte par
// `power/house-power.sh`) et celle de chaque caméra (le PoE lu par House API chez le switch) ; les lampes Hue (estimation de House API) pour l'énergie.
import { readFile } from 'node:fs/promises'
import { request } from 'node:https'

export interface CpuPower {
  watts: number
  /** Âge de la mesure, en secondes. */
  ageSeconds: number
}

export interface CameraPower {
  camera: string
  watts: number
  powered: boolean
}

/** Au-delà de cet âge, la mesure du processeur est jugée perdue (le service de l'hôte est arrêté). */
const MAX_AGE_SECONDS = 60

export const parseCpuPower = (text: string, nowSeconds: number): CpuPower | null => {
  try {
    const data = JSON.parse(text) as { watts?: unknown; at?: unknown }
    if (typeof data.watts !== 'number' || typeof data.at !== 'number') return null
    const ageSeconds = Math.max(0, nowSeconds - data.at)
    return ageSeconds > MAX_AGE_SECONDS ? null : { watts: data.watts, ageSeconds }
  } catch {
    return null
  }
}

export const readCpuPower = async (file: string): Promise<CpuPower | null> =>
  parseCpuPower(await readFile(file, 'utf8').catch(() => ''), Math.floor(Date.now() / 1000))

export const parseCameras = (data: unknown): CameraPower[] | null => {
  if (!Array.isArray(data)) return null
  return data.flatMap((item) => {
    const entry = item as { camera?: unknown; watts?: unknown; powered?: unknown }
    return typeof entry.camera === 'string' && typeof entry.watts === 'number'
      ? [{ camera: entry.camera, watts: entry.watts, powered: entry.powered === true }]
      : []
  })
}

export interface ApiTarget {
  /** Par exemple https://api:8080 */
  url: string
  key: string
  /** La CA de la maison, qui signe le certificat de l'API. */
  ca: string
  /** Un nom du certificat (l'API est jointe par « api », qui n'y figure pas). */
  servername: string
}

export interface LampPower {
  /** Le nom de la lampe chez le pont Hue. */
  lamp: string
  /** La puissance estimée par House API (`watts` de `GET /hue`). */
  watts: number
  /** Allumée : l'état « on » du pont, lampe joignable (la veille de l'éteinte ne compte pas). */
  on: boolean
}

/**
 * Les lampes Hue **placées dans une zone de la maison** (identifiants du pont) : celles de la page Lumière hors du groupe « À placer ». Seules elles comptent dans la consommation. **Copie assumée**
 * des lampes de `ZONES` dans `web/src/components/Lights/constants.ts` : si l'un change, changer l'autre.
 */
const PLACED_LAMPS: ReadonlySet<string> = new Set(['2', '15', '9', '10', '19', '8', '6', '4', '28', '13', '14', '3', '5', '7', '27', '11', '16', '18', '22', '26'])

/** Les lampes de `GET /hue` (pièces et leurs lampes), chacune une fois même si plusieurs pièces la citent ; une lampe sans estimation (`watts` nul) ou « à placer » (hors de `PLACED_LAMPS`) est laissée de côté. */
export const parseLamps = (data: unknown): LampPower[] | null => {
  if (!Array.isArray(data)) return null
  const lamps = new Map<string, LampPower>()
  for (const room of data as { lights?: unknown }[]) {
    if (!Array.isArray(room?.lights)) continue
    for (const item of room.lights as { id?: unknown; name?: unknown; watts?: unknown; on?: unknown; reachable?: unknown }[]) {
      if (
        (typeof item.id === 'string' || typeof item.id === 'number') &&
        PLACED_LAMPS.has(String(item.id)) &&
        typeof item.name === 'string' &&
        typeof item.watts === 'number'
      ) {
        lamps.set(String(item.id), { lamp: item.name, watts: item.watts, on: item.on === true && item.reachable !== false })
      }
    }
  }
  return [...lamps.values()]
}

/** La box télé et la télé : estimées d'après l'état de la box (la télé s'allume et s'éteint avec elle) : la télé LG 55LA620S (85 W, fiche du fabricant) + la box (8 W estimés) allumées, 1 W quand la box est éteinte ou en veille (la télé aussi : environ 0,5 W chacune). */
export const TV_ON_WATTS = 93
export const TV_OFF_WATTS = 1

/** L'état de la box télé (Freebox Player) dans `GET /box` : sa puissance estimée selon qu'elle est active ; null si la box ne la liste pas. */
export const parseTvPower = (data: unknown): RackPower | null => {
  const devices = (data as { devices?: unknown } | null)?.devices
  if (!Array.isArray(devices)) return null
  const player = devices.find((device: { type?: unknown }) => typeof device?.type === 'string' && device.type.startsWith('freebox_pop')) as { active?: unknown } | undefined
  if (!player) return null
  return player.active === true ? { watts: TV_ON_WATTS, on: true } : { watts: TV_OFF_WATTS, on: false }
}

/** La baie réseau : la puissance mesurée par sa prise Tapo (`watts` de `GET /rack`). */
export interface RackPower {
  watts: number
  /** Allumée (la prise du chauffage) ; absente : toujours alimentée (la baie). */
  on?: boolean
}

/** La prise du chauffage de `GET /plug` : sa puissance mesurée et son état ; null si elle ne mesure pas (prise Kasa : pas de `watts`). */
export const parseHeatingPower = (data: unknown): RackPower | null => {
  const plug = data as { watts?: unknown; on?: unknown } | null
  return typeof plug?.watts === 'number' && Number.isFinite(plug.watts) ? { watts: plug.watts, on: plug.on === true } : null
}

/** La mesure de `GET /rack` ; null si elle n'a pas de puissance lisible. */
export const parseRackPower = (data: unknown): RackPower | null => {
  const watts = (data as { watts?: unknown } | null)?.watts
  return typeof watts === 'number' && Number.isFinite(watts) ? { watts } : null
}

export interface AcPower {
  /** L'identifiant de l'unité (« chambre-matou »). */
  unit: string
  /** Son nom affiché. */
  name: string
  /** La puissance que l'unité dit consommer (`watts` de `GET /ac`). */
  watts: number
  /** Allumée (`power` de `GET /ac`). */
  on: boolean
}

/** Les pompes à chaleur de `GET /ac` : celles qui répondent et donnent une puissance. */
export const parseAcPower = (data: unknown): AcPower[] | null => {
  const units = (data as { units?: unknown } | null)?.units
  if (!Array.isArray(units)) return null
  return units.flatMap((unit: { id?: unknown; name?: unknown; reachable?: unknown; watts?: unknown; power?: unknown }) =>
    unit?.reachable === true && typeof unit.id === 'string' && typeof unit.name === 'string' && typeof unit.watts === 'number' && Number.isFinite(unit.watts)
      ? [{ unit: unit.id, name: unit.name, watts: unit.watts, on: unit.power === true }]
      : [],
  )
}

/** Lit `path` chez House API (même clé, même CA) et le passe à `parse` ; échoue avec un message lisible. */
export const fetchApi = <T>(target: ApiTarget, path: string, parse: (data: unknown) => T | null): Promise<T> =>
  new Promise((resolve, reject) => {
    const req = request(
      `${target.url}${path}`,
      { headers: { 'X-House-Key': target.key }, ca: target.ca, servername: target.servername, timeout: 8000 },
      (res) => {
        let text = ''
        res.setEncoding('utf8')
        res.on('data', (chunk: string) => (text += chunk))
        res.on('end', () => {
          if (res.statusCode !== 200) return reject(new Error(`API : réponse ${res.statusCode}`))
          try {
            const parsed = parse(JSON.parse(text))
            if (parsed) resolve(parsed)
            else reject(new Error('API : réponse inattendue'))
          } catch {
            reject(new Error('API : réponse illisible'))
          }
        })
      },
    )
    req.on('error', (error) => reject(new Error(`API : ${error.message}`)))
    req.on('timeout', () => req.destroy(new Error('pas de réponse')))
    req.end()
  })

/** Envoie un ordre à House API (même clé, même CA) : `method` sur `path` avec un corps JSON ; échoue (message lisible) si la réponse n'est pas 2xx. */
export const sendApi = (target: ApiTarget, method: 'PUT' | 'POST', path: string, body: unknown): Promise<void> =>
  new Promise((resolve, reject) => {
    const text = JSON.stringify(body)
    const req = request(
      `${target.url}${path}`,
      { method, headers: { 'X-House-Key': target.key, 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(text) }, ca: target.ca, servername: target.servername, timeout: 8000 },
      (res) => {
        res.resume()
        res.on('end', () => (res.statusCode !== undefined && res.statusCode >= 200 && res.statusCode < 300 ? resolve() : reject(new Error(`API : réponse ${res.statusCode}`))))
      },
    )
    req.on('error', (error) => reject(new Error(`API : ${error.message}`)))
    req.on('timeout', () => req.destroy(new Error('pas de réponse')))
    req.end(text)
  })

/** L'état PoE des caméras, lu chez House API (`GET /poe`). */
export const fetchCameraPower = (target: ApiTarget): Promise<CameraPower[]> => fetchApi(target, '/poe', parseCameras)

/** La puissance estimée des lampes Hue, lue chez House API (`GET /hue`). */
export const fetchLampPower = (target: ApiTarget): Promise<LampPower[]> => fetchApi(target, '/hue', parseLamps)

/** La puissance mesurée du chauffage de la volière, lue chez House API (`GET /plug`). */
export const fetchHeatingPower = (target: ApiTarget): Promise<RackPower> => fetchApi(target, '/plug', parseHeatingPower)

/** La puissance de la baie réseau, lue chez House API (`GET /rack`). */
export const fetchRackPower = (target: ApiTarget): Promise<RackPower> => fetchApi(target, '/rack', parseRackPower)

/** La puissance du frigo, lue chez House API (`GET /fridge`, même forme que `/rack`). */
export const fetchFridgePower = (target: ApiTarget): Promise<RackPower> => fetchApi(target, '/fridge', parseRackPower)

/** La box télé et la télé, lues dans l'état des appareils de la Freebox (`GET /box`). */
export const fetchTvPower = (target: ApiTarget): Promise<RackPower> => fetchApi(target, '/box', parseTvPower)

/** La puissance du bureau, lue chez House API (`GET /desk`, même forme que `/rack`). */
export const fetchDeskPower = (target: ApiTarget): Promise<RackPower> => fetchApi(target, '/desk', parseRackPower)

/** La puissance de la machine à laver, lue chez House API (`GET /washer`, même forme que `/rack`). */
export const fetchWasherPower = (target: ApiTarget): Promise<RackPower> => fetchApi(target, '/washer', parseRackPower)

/** La puissance des pompes à chaleur, lue chez House API (`GET /ac`). */
export const fetchAcPower = (target: ApiTarget): Promise<AcPower[]> => fetchApi(target, '/ac', parseAcPower)
