// Les détecteurs d'ouverture Zigbee (Sonoff, par la clé et Zigbee2MQTT). Chaque emplacement de la maison a déjà son nom : « Associer » ouvre le réseau,
// et le premier capteur qui arrive prend ce nom (`friendly_name` = l'identifiant de l'emplacement). Une ouverture pendant une absence prévient.
// Le dernier état de chaque capteur est gardé dans `house_state` (clé `zigbee`) : Zigbee2MQTT ne le redit pas après un redémarrage.
import type { ZigbeeBus } from '../lib/zigbeeBus.ts'
import type { DocStore } from '../lib/docStore.ts'

/** Les emplacements : les mêmes identifiants que dans la vue 3D de la WebApp. */
export const OPENINGS = [
  { id: 'porte-voliere', name: 'Porte de la volière' },
  { id: 'portillon', name: 'Portillon' },
  { id: 'portail', name: 'Portail' },
  { id: 'porte-entree', name: 'Porte d’entrée' },
  { id: 'porte-sas', name: 'Porte du sas' },
  { id: 'porte-fenetre', name: 'Porte-fenêtre' },
  { id: 'fenetre-salon', name: 'Fenêtre du salon' },
  { id: 'fenetre-bureau', name: 'Fenêtre du bureau' },
  { id: 'fenetre-matou', name: 'Fenêtre de la chambre Matou' },
  { id: 'fenetre-cuisine-1', name: 'Fenêtre de la cuisine 1' },
  { id: 'fenetre-cuisine-2', name: 'Fenêtre de la cuisine 2' },
  { id: 'fenetre-coin-repas', name: 'Fenêtre du coin repas' },
  { id: 'fenetre-sdb', name: 'Fenêtre de la salle de bain' },
  { id: 'fenetre-amis', name: 'Fenêtre de la chambre d’invité' },
  { id: 'fenetre-sas', name: 'Fenêtre du sas' },
] as const

/** Durée d'ouverture du réseau pour associer un capteur (s), le maximum de Zigbee. */
export const PAIR_SECONDS = 254
/** Deux alertes d'un même capteur sont espacées d'au moins cette durée (un portail qui bat au vent). */
export const ALERT_EVERY_MS = 60_000

export interface Opening {
  id: string
  name: string
  paired: boolean
  /** null tant que le capteur n'a rien dit. */
  open: boolean | null
  battery: number | null
  /** Le dernier changement d'état (ms). */
  at: number | null
  /** Ouvert pendant l'absence en cours, même refermé depuis : la vue 3D le signale. */
  alert: boolean
}

export interface ZigbeeState {
  online: boolean
  /** L'emplacement en cours d'association. */
  pairing: string | null
  openings: Opening[]
}

interface Saved {
  open: boolean
  battery: number | null
  at: number
  /** La dernière ouverture. */
  openedAt?: number
}

interface Options {
  bus: Pick<ZigbeeBus, 'publish' | 'listen'>
  store: DocStore
  /** La maison est-elle en absence (« Je pars » ou mode vacances) ? */
  away: () => boolean
  /** Depuis quand (ms) dure l'absence en cours. */
  awaySince?: () => number | null
  onAlert?: (opening: { id: string; name: string }, at: number) => void
  /** Appelé à chaque ouverture, absence ou non. */
  onOpen?: (id: string) => void
  /** Appelé à chaque fermeture. */
  onClose?: (id: string) => void
  /** Appelé à chaque ouverture et fermeture : la ligne du journal (`opening_log`). */
  onChange?: (entry: { at: number; opening: string; name: string; open: boolean; battery: number | null; away: boolean }) => void
  now?: () => number
}

/** Le message du chat (et de Telegram) pour une ouverture pendant une absence. */
export const openingMessage = ({ name }: { name: string }, at: number, timeZone = 'Europe/Paris'): string => {
  const time = new Date(at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone })
  return `🚨 **Ouverture pendant l’absence** · ${name} · ${time}`
}

const GATES: Record<string, string> = { portail: 'Portail ouvert', portillon: 'Portillon ouvert' }
/** Le message du chat (et de Telegram) quand le portail ou le portillon s’ouvre hors absence ; null pour les autres capteurs, et au plus un par minute et par capteur. */
export const createGateNotice = (now: () => number = Date.now, timeZone = 'Europe/Paris') => {
  const last = new Map<string, number>()
  return (id: string): string | null => {
    const label = GATES[id]
    const at = now()
    if (!label || at - (last.get(id) ?? -Infinity) < 60_000) return null
    last.set(id, at)
    return `🚪 **${label}** · ${new Date(at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone })}`
  }
}

const parse = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown
  } catch {
    return null
  }
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null

export const createZigbeeService = ({ bus, store, away, awaySince = () => null, onAlert, onOpen, onClose, onChange, now = Date.now }: Options) => {
  let online = false
  let paired = new Set<string>()
  let listed = false
  let pairing: { id: string; until: number } | null = null
  const alerted = new Map<string, number>()

  const saved = (): Record<string, Saved> => {
    const doc = (() => {
      try {
        return parse(store.read())
      } catch {
        return null
      }
    })()
    return isRecord(doc) ? (doc as Record<string, Saved>) : {}
  }

  const current = (): string | null => (pairing && pairing.until > now() ? pairing.id : null)

  const join = (time: number): void => bus.publish('zigbee2mqtt/bridge/request/permit_join', { time })

  /** Un état d'un capteur : on le garde, et une ouverture pendant une absence prévient. */
  const report = (id: string, name: string, message: Record<string, unknown>): void => {
    if (typeof message.contact !== 'boolean') return
    const all = saved()
    const before = all[id]
    const open = !message.contact
    const battery = typeof message.battery === 'number' ? message.battery : (before?.battery ?? null)
    const changed = before?.open !== open
    const at = changed ? now() : before.at
    const openedAt = changed && open ? at : before?.openedAt
    store.write(JSON.stringify({ ...all, [id]: { open, battery, at, openedAt } }))
    if (changed) onChange?.({ at: Math.floor(at / 1000), opening: id, name, open, battery, away: away() })
    if (!changed) return
    if (!open) return onClose?.(id)
    onOpen?.(id)
    if (!away() || at - (alerted.get(id) ?? -ALERT_EVERY_MS) < ALERT_EVERY_MS) return
    alerted.set(id, at)
    onAlert?.({ id, name }, at)
  }

  const receive = (topic: string, payload: string): void => {
    const message = parse(payload)
    const path = topic.replace(/^zigbee2mqtt\//, '')
    if (path === 'bridge/state') {
      online = isRecord(message) && message.state === 'online'
    } else if (path === 'bridge/devices' && Array.isArray(message)) {
      paired = new Set(message.filter(isRecord).map((device) => String(device.friendly_name)))
      listed = true
    } else if (path === 'bridge/event' && isRecord(message) && isRecord(message.data)) {
      const id = current()
      const { ieee_address: address, status } = message.data
      if (!id || message.type !== 'device_interview' || status !== 'successful' || typeof address !== 'string') return
      bus.publish('zigbee2mqtt/bridge/request/device/rename', { from: address, to: id })
      pairing = null
      join(0)
    } else if (isRecord(message)) {
      const opening = OPENINGS.find((item) => item.id === path)
      if (opening) report(opening.id, opening.name, message)
    }
  }
  bus.listen(receive)

  const get = (): ZigbeeState => {
    const all = saved()
    const absent = away()
    const since = awaySince()
    return {
      online,
      pairing: current(),
      openings: OPENINGS.map(({ id, name }) => {
        // Capteur retiré ou déplacé : son dernier état ne vaut plus pour cet emplacement.
        const state = listed && !paired.has(id) ? undefined : all[id]
        return { id, name, paired: paired.has(id), open: state?.open ?? null, battery: state?.battery ?? null, at: state?.at ?? null, alert: absent && (state?.open === true || (since !== null && (state?.openedAt ?? 0) >= since)) }
      }),
    }
  }

  return {
    get,
    /** Ouvre le réseau : le prochain capteur prend le nom de l'emplacement ; false si l'emplacement est inconnu ou déjà associé. */
    pair: (id: string): boolean => {
      if (!OPENINGS.some((item) => item.id === id) || paired.has(id)) return false
      pairing = { id, until: now() + PAIR_SECONDS * 1000 }
      join(PAIR_SECONDS)
      return true
    },
    cancel: (): void => {
      pairing = null
      join(0)
    },
  }
}

export type ZigbeeService = ReturnType<typeof createZigbeeService>
