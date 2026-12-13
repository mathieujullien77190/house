// « Bloquer les nouveaux appareils » (onglet Automatisations) : un interrupteur, document `wifi-guard` de `house_state` `{enabled, allowed}` (coupé par défaut). Activé, un tour toutes les 5 s exclut du WiFi
// (filtrage MAC de la box, sans limite de durée) tout appareil connecté sans fil qui n'est ni de la maison ni autorisé. `allowed` : les adresses réadmises par l'utilisateur (onglet Box), que « Exclure » retire.
import type { DocStore } from '../lib/docStore.ts'
import type { BoxRepository } from '../repositories/boxRepository.ts'
import type { BoxService } from './boxService.ts'

export const WIFI_GUARD_TICK_MS = 5_000

export interface WifiGuardState {
  enabled: boolean
}

interface Doc extends WifiGuardState {
  allowed: string[]
}

interface Options {
  box: Pick<BoxService, 'stations' | 'macFilter' | 'setExcluded'>
  repo: Pick<BoxRepository, 'homeList' | 'guestList'>
  store: DocStore
  /** Appelé pour chaque appareil que le tour vient d'exclure. */
  onBlock?: (device: { mac: string; name: string }) => void
}

/** Le message du chat pour un appareil exclu, avec sa date et son heure. */
export const wifiBlockedMessage = ({ mac, name }: { mac: string; name: string }, at: number = Date.now(), timeZone = 'Europe/Paris'): string => {
  const time = new Date(at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone })
  return `📵 **Nouvel appareil WiFi bloqué** · ${name && name !== mac ? `${name} (${mac})` : mac} · ${time}`
}

export const createWifiGuard = ({ box, repo, store, onBlock }: Options) => {
  let running = false

  const read = (): Doc => {
    try {
      const doc = JSON.parse(store.read()) as { enabled?: unknown; allowed?: unknown }
      return { enabled: doc.enabled === true, allowed: Array.isArray(doc.allowed) ? (doc.allowed as string[]) : [] }
    } catch {
      return { enabled: false, allowed: [] }
    }
  }
  const write = (doc: Doc): void => store.write(JSON.stringify(doc))

  /** Un tour ; rend les adresses exclues. */
  const tick = async (): Promise<string[]> => {
    if (!read().enabled) return []
    const home = new Set(repo.homeList().map((device) => device.mac))
    // Sans la liste de la maison, tout le monde serait un intrus : on ne fait rien.
    if (home.size === 0) return []
    // Seulement les invités déjà notés par House Sync : ils sont dans l'onglet Box, avec leur bouton « Réadmettre ».
    const known = new Map(repo.guestList().map((guest) => [guest.mac, guest.name]))
    const strangers = (await box.stations()).filter((mac) => !home.has(mac) && known.has(mac))
    if (strangers.length === 0) return []
    const listed = new Set((await box.macFilter()).entries.filter((entry) => entry.type === 'blacklist').map((entry) => entry.mac))
    // La liste des autorisés est relue ici : une réadmission faite pendant le tour compte.
    const allowed = new Set(read().allowed)
    const targets = strangers.filter((mac) => !allowed.has(mac) && !listed.has(mac))
    for (const mac of targets) {
      await box.setExcluded(mac, true)
      onBlock?.({ mac, name: known.get(mac) ?? mac })
    }
    return targets
  }

  return {
    get: (): WifiGuardState => ({ enabled: read().enabled }),
    setEnabled: (enabled: boolean): WifiGuardState => {
      write({ ...read(), enabled })
      return { enabled }
    },
    /** « Réadmettre » (`true`) ou « Exclure » (`false`) : retient ou oublie l'autorisation. */
    allow: (mac: string, allowed: boolean): void => {
      const doc = read()
      write({ ...doc, allowed: [...doc.allowed.filter((other) => other !== mac), ...(allowed ? [mac] : [])] })
    },
    tick,
    start: (): void => {
      setInterval(() => {
        if (running) return
        running = true
        tick()
          .catch((error: unknown) => console.error('wifi-guard', error instanceof Error ? error.message : error))
          .finally(() => (running = false))
      }, WIFI_GUARD_TICK_MS).unref()
    },
  }
}

export type WifiGuard = ReturnType<typeof createWifiGuard>
