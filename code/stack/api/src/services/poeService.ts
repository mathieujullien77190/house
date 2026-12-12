// Allumer ou éteindre une caméra : on coupe ou on rend le PoE du port du switch où elle est branchée.
import type { PortStatus, SwitchClient } from '../lib/switchClient.ts'

export interface CameraPower {
  camera: string
  port: number
  /** Le PoE du port est activé. */
  on: boolean
  /** Le switch alimente bien la caméra (elle peut mettre un moment à démarrer ou à s'éteindre). */
  powered: boolean
  watts: number
  /** go2rtc reçoit bien le flux de la caméra : elle a fini de démarrer (compter une minute après le courant). */
  streaming: boolean
}

export class UnknownCamera extends Error {}

const CACHE_MS = 3000

const toPower = (camera: string, status: PortStatus, streaming: boolean): CameraPower => ({
  camera,
  port: status.port,
  on: status.enabled,
  powered: status.powered,
  watts: status.watts,
  streaming,
})

interface Go2rtcStreams {
  [name: string]: { producers?: { bytes_recv?: number }[] }
}

/**
 * Le flux principal de la caméra arrive-t-il à go2rtc ? go2rtc garde le producteur d'une caméra éteinte : on compte
 * donc les octets reçus et le flux est vivant quand ce total a grandi depuis la lecture précédente (le total ne
 * bouge plus quand la caméra est coupée ou démarre). À la première lecture, on suppose que oui. Faux si go2rtc ne répond pas.
 */
const createStreamWatch = (go2rtcFor: (camera: string) => string) => {
  const lastBytes = new Map<string, number>()
  return async (camera: string): Promise<boolean> => {
    try {
      const res = await fetch(`${go2rtcFor(camera)}/api/streams`, { signal: AbortSignal.timeout(2000) })
      if (!res.ok) return false
      const streams = (await res.json()) as Go2rtcStreams
      const bytes = (streams[`${camera}_main`]?.producers ?? []).reduce((sum, producer) => sum + (producer.bytes_recv ?? 0), 0)
      const previous = lastBytes.get(camera)
      lastBytes.set(camera, bytes)
      return previous === undefined ? bytes > 0 : bytes > previous
    } catch {
      return false
    }
  }
}

/** La carte répond-elle à `url` (en 2 s) ? */
const answers = async (url: string): Promise<boolean> => {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2000) })
    void res.body?.cancel()
    return res.ok
  } catch {
    return false
  }
}

/** Un switch PoE et les caméras qui y sont branchées (caméra → numéro de port). */
export interface PoeSwitch {
  client: SwitchClient
  ports: Record<string, number>
}

/** Le premier switch, plus d'autres facultatifs : une caméra est pilotée par le switch où elle est branchée. */
export const createPoeService = (client: SwitchClient, firstPorts: Record<string, number>, go2rtcFor: (camera: string) => string, others: PoeSwitch[] = [], known: string[] = [], probes: Record<string, string> = {}, wanted: Record<string, () => boolean> = {}) => {
  const switches: PoeSwitch[] = [{ client, ports: firstPorts }, ...others]
  let cache: { at: number; value: CameraPower[] } | null = null
  const isStreaming = createStreamWatch(go2rtcFor)
  // Une caméra sans port lisible (son switch n'est pas relié) n'a pas de mesure : son flux seul dit si elle marche (port 0, 0 W).
  const unmeasured = known.filter((camera) => !switches.some(({ ports }) => Object.hasOwn(ports, camera)))

  return {
    /** L'état de chaque caméra branchée à un port connu, mis en cache quelques secondes (le switch est lent). */
    list: async (): Promise<CameraPower[]> => {
      if (cache && Date.now() - cache.at < CACHE_MS) return cache.value
      const groups = await Promise.all(
        switches.map(async ({ client: one, ports }) => {
          const statuses = await one.ports()
          return Promise.all(Object.entries(ports).map(async ([camera, port]) => toPower(camera, statuses[port - 1], await isStreaming(camera))))
        }),
      )
      const blind = await Promise.all(
        unmeasured.map(async (camera): Promise<CameraPower> => {
          // Une caméra sans enregistreur (le salon) n'a pas de flux permanent chez go2rtc : on demande à la carte elle-même si elle répond.
          // `wanted` : une caméra que l'utilisateur a coupée (le salon quand la détection d'intrusion est coupée) est éteinte, sans interroger la carte.
          const streaming = wanted[camera]?.() === false ? false : probes[camera] ? await answers(probes[camera]) : await isStreaming(camera)
          return { camera, port: 0, on: streaming, powered: streaming, watts: 0, streaming }
        }),
      )
      const value = [...groups.flat(), ...blind]
      cache = { at: Date.now(), value }
      return value
    },
    set: async (camera: string, on: boolean): Promise<CameraPower> => {
      // Object.hasOwn : « constructor » ou « toString » ne sont pas des caméras (ports[camera] y trouverait une fonction).
      const found = switches.find(({ ports }) => Object.hasOwn(ports, camera))
      if (!found) throw new UnknownCamera(camera)
      const status = await found.client.setPoe(found.ports[camera], on)
      cache = null
      return toPower(camera, status, await isStreaming(camera))
    },
  }
}

export type PoeService = ReturnType<typeof createPoeService>
