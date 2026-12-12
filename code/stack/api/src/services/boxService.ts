// La Freebox : son état (ligne, WiFi, appareils connectés) lu en parallèle, et l'interrupteur du WiFi. Chaque lecture qui échoue laisse son champ à null sans faire tomber les autres ;
// la box est dite injoignable (`reachable: false`) quand aucune des quatre ne répond. Le signal WiFi de chaque appareil vient des stations des points d'accès (cache de 10 s).
import { FreeboxError, type FreeboxClient } from '../lib/freebox.ts'

interface BoxDevice {
  name: string
  ip: string | null
  mac: string
  active: boolean
  /** Vrai : l'appareil a un bail DHCP statique (IP réservée) ; faux : adresse dynamique ; null : la liste des baux n'a pas pu être lue. */
  staticLease: boolean | null
  type: string | null
  vendor: string | null
  /** Le signal WiFi en dBm, mesuré par la box pour chaque appareil connecté à son WiFi ; null : câblé, absent, ou stations illisibles. */
  signal?: number | null
  /** La bande du point d'accès de l'appareil (`2.4GHz`, `5GHz`, `6GHz`, `60GHz`) ; null sans signal. */
  band?: string | null
}

/** La liste des stations WiFi : lue (`ok`), refusée faute de droit (`denied`, la box répond `insufficient_rights`), ou illisible (`error`). */
type SignalAccess = 'ok' | 'denied' | 'error'

export interface BoxState {
  configured: boolean
  reachable: boolean
  model: string | null
  firmware: string | null
  /** Secondes depuis le dernier démarrage de la box. */
  uptime: number | null
  /** Débits en octets par seconde. */
  connection: { state: string | null; type: string | null; ipv4: string | null; rateDown: number | null; rateUp: number | null } | null
  wifi: { enabled: boolean } | null
  devices: BoxDevice[]
  /** D'où viennent les signaux des appareils (`signal`) ; null sans box configurée. */
  signalAccess: SignalAccess | null
}

/** Le WiFi invité de la box (réseau « invité » : une clé personnalisée). Le mot de passe n'est rendu que par `GET /box/guest-wifi`, jamais par `GET /box`. */
interface GuestWifi {
  ssid: string | null
  password: string
  description: string | null
  /** Le nombre d'appareils qui peuvent l'utiliser en même temps, et ceux qui l'utilisent. */
  maxUses: number | null
  users: number
}

/** Le filtrage par adresse MAC du WiFi de la box : son mode (`disabled`, `blacklist`, `whitelist`) et les adresses listées. */
interface MacFilter {
  state: string | null
  entries: { id: string; mac: string; type: string }[]
}

/** Le mode du filtrage MAC est la liste blanche : exclure un appareil n'aurait aucun sens, la box n'est pas modifiée. */
export class WhitelistMode extends Error {
  constructor() {
    super('la box est en liste blanche')
    this.name = 'WhitelistMode'
  }
}

export const EXCLUDE_COMMENT = 'House : invité exclu'

export interface BoxService {
  state: () => Promise<BoxState>
  /** Tous les appareils que la box connaît, lus en GET seulement. Échoue (erreur) quand la box ne répond pas : le surveillant ne change alors rien. */
  lanDevices: () => Promise<BoxDevice[]>
  /** Null quand la box n'a aucune clé invité. */
  guestWifi: () => Promise<GuestWifi | null>
  setWifi: (enabled: boolean) => Promise<{ enabled: boolean }>
  /** Les adresses (en majuscules) des appareils connectés au WiFi en ce moment. */
  stations: () => Promise<string[]>
  /** Lecture (GET) du filtrage MAC du WiFi. */
  macFilter: () => Promise<MacFilter>
  /** Exclut (liste noire du WiFi) ou réadmet un appareil par sa MAC. Seule écriture de la box en dehors du WiFi ; lève `WhitelistMode` si la box est en liste blanche. */
  setExcluded: (mac: string, excluded: boolean) => Promise<{ excluded: boolean }>
}

interface RawSystem {
  uptime_val?: number
  firmware_version?: string
  board_name?: string
  model_info?: { pretty_name?: string }
}
interface RawConnection {
  state?: string
  type?: string
  ipv4?: string
  rate_down?: number
  rate_up?: number
}
interface RawHost {
  primary_name?: string
  names?: { name?: string }[]
  l2ident?: { id?: string }
  active?: boolean
  host_type?: string
  vendor_name?: string
  l3connectivities?: { af?: string; addr?: string; active?: boolean }[]
}

interface RawMacFilter {
  id?: string
  mac?: string
  type?: string
}

/** La box ne rend pas de `result` pour une liste vide (`{"success": true}`) : une liste absente vaut une liste vide. */
const toFilterEntries = (raw: RawMacFilter[] | undefined): MacFilter['entries'] =>
  (raw ?? []).flatMap((entry) => (entry.id && entry.mac ? [{ id: entry.id, mac: entry.mac.toUpperCase(), type: entry.type ?? '' }] : []))

interface RawCustomKey {
  users?: unknown[]
  params?: { key?: string; description?: string; max_use_count?: number }
}
interface RawBss {
  status?: { custom_key_ssid?: string }
}

interface RawAp {
  id?: number
  config?: { band?: string }
}
interface RawStation {
  mac?: string
  signal?: number
  host?: { l2ident?: { id?: string } }
}

/** Le signal (dBm) et la bande de chaque station WiFi, par MAC en majuscules. */
type Signals = Map<string, { signal: number; band: string | null }>
interface Wireless {
  access: SignalAccess
  signals: Signals
}

/** La bande d'un point d'accès, d'après le code de la box. */
const BANDS: Record<string, string> = { '2d4g': '2.4GHz', '5g': '5GHz', '6g': '6GHz', '60g': '60GHz' }

/** Les stations se relisent au plus toutes les 10 s (l'onglet Box relit `/box` toutes les 12 s, House Sync toutes les 15 s) ; un refus de droit est gardé 5 min. */
export const SIGNALS_CACHE_MS = 10_000
export const DENIED_CACHE_MS = 300_000

const deniedBy = (error: unknown): boolean => error instanceof FreeboxError && error.code === 'insufficient_rights'

/** Les stations de tous les points d'accès (`/wifi/ap/`, puis `/wifi/ap/{id}/stations/`) ; un point d'accès illisible est sauté. Ne lève jamais. */
const readSignals = async (client: FreeboxClient): Promise<Wireless> => {
  const signals: Signals = new Map()
  let aps: RawAp[]
  try {
    aps = (await client.get<RawAp[] | undefined>('/wifi/ap/')) ?? []
  } catch (error) {
    return { access: deniedBy(error) ? 'denied' : 'error', signals }
  }
  const lists = await Promise.allSettled(aps.map((ap) => client.get<RawStation[] | undefined>(`/wifi/ap/${ap.id}/stations/`)))
  lists.forEach((list, index) => {
    if (list.status !== 'fulfilled') return
    const band = BANDS[aps[index].config?.band ?? ''] ?? null
    for (const station of list.value ?? []) {
      const mac = (station.mac ?? station.host?.l2ident?.id ?? '').toUpperCase()
      if (mac && typeof station.signal === 'number') signals.set(mac, { signal: station.signal, band })
    }
  })
  const failed = lists.flatMap((list) => (list.status === 'rejected' ? [list.reason as unknown] : []))
  if (aps.length > 0 && failed.length === aps.length) return { access: failed.every(deniedBy) ? 'denied' : 'error', signals }
  return { access: 'ok', signals }
}

export const NOT_CONFIGURED: BoxState = { configured: false, reachable: false, model: null, firmware: null, uptime: null, connection: null, wifi: null, devices: [], signalAccess: null }

const toDevice = (host: RawHost, leases: Set<string> | null, signals: Signals = new Map()): BoxDevice => {
  const mac = host.l2ident?.id ?? ''
  const addresses = (host.l3connectivities ?? []).filter((entry) => entry.af === 'ipv4' && entry.addr)
  const ip = (addresses.find((entry) => entry.active) ?? addresses[0])?.addr ?? null
  return {
      name: host.primary_name || host.names?.find((entry) => entry.name)?.name || mac || 'Appareil sans nom',
      ip,
      mac,
      active: host.active === true,
      staticLease: leases === null ? null : leases.has(mac.toUpperCase()),
      type: host.host_type || null,
      vendor: host.vendor_name || null,
      signal: signals.get(mac.toUpperCase())?.signal ?? null,
      band: signals.get(mac.toUpperCase())?.band ?? null,
    }
  }

  /** Les appareils actifs d'abord, puis par nom. */
const sortDevices = (devices: BoxDevice[]): BoxDevice[] =>
    [...devices].sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }))

  /** `now` : les millisecondes depuis 1970 (injectée pour les essais), pour le cache des stations WiFi. */
  export const createBoxService = (client: FreeboxClient, now: () => number = Date.now): BoxService => {
    let cached: { at: number; value: Promise<Wireless> } | null = null
    // Les stations WiFi, gardées `SIGNALS_CACHE_MS` (un refus de droit : `DENIED_CACHE_MS`) ; des lectures simultanées partagent la même requête.
    const wireless = async (): Promise<Wireless> => {
      if (cached) {
        const result = await cached.value
        if (now() - cached.at < (result.access === 'denied' ? DENIED_CACHE_MS : SIGNALS_CACHE_MS)) return result
      }
      const value = readSignals(client)
      cached = { at: now(), value }
      return value
    }
    return {
    state: async () => {
      // Les stations WiFi ne lèvent jamais : elles disent seulement si leur lecture a marché (`signalAccess`).
      const [[system, connection, wifi, hosts, leases], radio] = await Promise.all([
        Promise.allSettled([
          client.get<RawSystem>('/system/'),
          client.get<RawConnection>('/connection/'),
          client.get<{ enabled?: boolean }>('/wifi/config/'),
          client.get<RawHost[]>('/lan/browser/pub/'),
          client.get<{ mac?: string }[]>('/dhcp/static_lease/'),
        ]),
        wireless(),
      ])
      const staticMacs = leases.status === 'fulfilled' ? new Set(leases.value.flatMap((lease) => (lease.mac ? [lease.mac.toUpperCase()] : []))) : null
      const ok = (item: PromiseSettledResult<unknown>) => item.status === 'fulfilled'
      return {
        configured: true,
        reachable: [system, connection, wifi, hosts].some(ok),
        model: system.status === 'fulfilled' ? (system.value.model_info?.pretty_name ?? system.value.board_name ?? null) : null,
        firmware: system.status === 'fulfilled' ? (system.value.firmware_version ?? null) : null,
        uptime: system.status === 'fulfilled' ? (system.value.uptime_val ?? null) : null,
        connection:
          connection.status === 'fulfilled'
            ? {
                state: connection.value.state ?? null,
                type: connection.value.type ?? null,
                ipv4: connection.value.ipv4 ?? null,
                rateDown: connection.value.rate_down ?? null,
                rateUp: connection.value.rate_up ?? null,
              }
            : null,
        wifi: wifi.status === 'fulfilled' && typeof wifi.value.enabled === 'boolean' ? { enabled: wifi.value.enabled } : null,
        devices: hosts.status === 'fulfilled' ? sortDevices(hosts.value.map((host) => toDevice(host, staticMacs, radio.signals))) : [],
        signalAccess: radio.access,
      }
    },
    lanDevices: async () => (await client.get<RawHost[]>('/lan/browser/pub/')).map((host) => toDevice(host, null)),
    guestWifi: async () => {
      const [keys, bss] = await Promise.all([client.get<RawCustomKey[]>('/wifi/custom_key/'), client.get<RawBss[]>('/wifi/bss/').catch(() => [] as RawBss[])])
      const key = keys.find((entry) => entry.params?.key)
      if (!key?.params?.key) return null
      return {
        ssid: bss.find((entry) => entry.status?.custom_key_ssid)?.status?.custom_key_ssid ?? null,
        password: key.params.key,
        description: key.params.description?.trim() || null,
        maxUses: key.params.max_use_count ?? null,
        users: key.users?.length ?? 0,
      }
    },
    stations: async () => {
      const aps = (await client.get<RawAp[] | undefined>('/wifi/ap/')) ?? []
      const lists = await Promise.all(aps.map((ap) => client.get<RawStation[] | undefined>(`/wifi/ap/${ap.id}/stations/`)))
      return lists.flatMap((list) => (list ?? []).flatMap((station) => (station.mac ? [station.mac.toUpperCase()] : [])))
    },
    macFilter: async () => {
      const [config, entries] = await Promise.all([client.get<{ mac_filter_state?: string }>('/wifi/config/'), client.get<RawMacFilter[]>('/wifi/mac_filter/')])
      return { state: config.mac_filter_state ?? null, entries: toFilterEntries(entries) }
    },
    setExcluded: async (mac, excluded) => {
      const [config, listed] = await Promise.all([client.get<{ mac_filter_state?: string }>('/wifi/config/'), client.get<RawMacFilter[]>('/wifi/mac_filter/')])
      const same = toFilterEntries(listed).filter((entry) => entry.mac === mac && entry.type === 'blacklist')
      if (!excluded) {
        for (const entry of same) await client.del(`/wifi/mac_filter/${encodeURIComponent(entry.id).replace(/%3A/gi, ':')}`)
        return { excluded: false }
      }
      if (config.mac_filter_state === 'whitelist') throw new WhitelistMode()
      // Le filtrage n'agit que s'il est en mode liste noire : on l'active seulement s'il était coupé.
      if (config.mac_filter_state === 'disabled') await client.put('/wifi/config/', { mac_filter_state: 'blacklist' })
      if (same.length === 0) await client.post('/wifi/mac_filter/', { mac, type: 'blacklist', comment: EXCLUDE_COMMENT })
      return { excluded: true }
    },
    setWifi: async (enabled) => {
      const config = await client.put<{ enabled: boolean }>('/wifi/config/', { enabled })
      return { enabled: config.enabled }
    },
  }
}
