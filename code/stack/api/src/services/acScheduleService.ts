// Les clims programmées (onglet Automatisations de la WebApp) : document `ac-schedule` de `house_state`, `{enabled, units, on, off}` (heures « HH:MM »,
// heure de Paris). Par défaut : les chambres, de 8 h à 10 h, activé. Un tour toutes les 30 s : à la minute de `on`, les clims s'allument (avec leur
// dernier mode et leur consigne), à celle de `off` elles s'éteignent. Un passage manqué (API arrêtée à cette minute) n'est pas rattrapé.
// Remplace les minuteurs systemd `house-ac-on` / `house-ac-off` du mini PC (déc. 2026) : la WebApp peut l'activer ou le couper.
import type { DocStore } from '../lib/docStore.ts'
import type { AcService } from './acService.ts'

export interface AcSchedule {
  enabled: boolean
  units: string[]
  on: string
  off: string
}

export const DEFAULT_AC_SCHEDULE: AcSchedule = { enabled: true, units: ['chambre-invite', 'chambre-matou'], on: '08:00', off: '10:00' }
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/
const TICK_MS = 30_000

/** Le document, ou les défauts s'il manque ou est abîmé (valeur par valeur). */
export const readAcSchedule = (file: DocStore): AcSchedule => {
  let parsed: Partial<Record<keyof AcSchedule, unknown>> = {}
  try {
    parsed = JSON.parse(file.read()) as typeof parsed
  } catch {
    return { ...DEFAULT_AC_SCHEDULE }
  }
  return {
    enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : DEFAULT_AC_SCHEDULE.enabled,
    units: Array.isArray(parsed.units) && parsed.units.every((unit) => typeof unit === 'string') ? (parsed.units as string[]) : DEFAULT_AC_SCHEDULE.units,
    on: typeof parsed.on === 'string' && TIME.test(parsed.on) ? parsed.on : DEFAULT_AC_SCHEDULE.on,
    off: typeof parsed.off === 'string' && TIME.test(parsed.off) ? parsed.off : DEFAULT_AC_SCHEDULE.off,
  }
}

/** La date et l'heure à Paris : `2026-12-02` et `08:00`. */
export const parisClock = (at: Date): { day: string; time: string } => {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(at)
      .map((part) => [part.type, part.value]),
  )
  return { day: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` }
}

interface Options {
  ac: AcService
  store: DocStore
  now?: () => Date
  log?: (message: string) => void
}

export const createAcSchedule = ({ ac, store, now = () => new Date(), log = (message) => console.log(message) }: Options) => {
  // Ce qui a déjà été fait à cette minute (le tour passe deux fois par minute).
  let done = ''
  const tick = async () => {
    const schedule = readAcSchedule(store)
    if (!schedule.enabled) return
    const { day, time } = parisClock(now())
    const action = time === schedule.on ? true : time === schedule.off ? false : null
    const key = `${day} ${time}`
    if (action === null || done === key) return
    done = key
    for (const unit of schedule.units) {
      try {
        await ac.update(unit, { power: action })
        log(`clims programmées : ${unit} ${action ? 'allumée' : 'éteinte'}`)
      } catch {
        log(`clims programmées : ${unit} n'a pas répondu`)
      }
    }
  }
  return {
    tick,
    get: (): AcSchedule => readAcSchedule(store),
    /** Active ou coupe la programmation ; rend le réglage. */
    setEnabled: (enabled: boolean): AcSchedule => {
      const next = { ...readAcSchedule(store), enabled }
      store.write(JSON.stringify(next))
      return next
    },
    start: () => {
      const timer = setInterval(() => void tick(), TICK_MS)
      timer.unref()
      return () => clearInterval(timer)
    },
  }
}

export type AcScheduleService = ReturnType<typeof createAcSchedule>
