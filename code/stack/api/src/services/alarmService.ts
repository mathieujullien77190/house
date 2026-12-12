// Les alarmes de l'enceinte Google Home (page Alarmes de la WebApp) : document `alarms` de `house_state`, `{slots}` où `slots` associe une heure « HH:MM » (heure de Paris,
// toutes les 30 min : « 08:00 », « 08:30 »…) au numéro de son (1 à 5) ; un créneau absent est coupé. Un tour toutes les 20 s : à la minute d'un créneau, l'enceinte joue son son
// (client Cast, lecteur standard : ce n'est pas une alarme native, elle n'apparaît pas dans l'appli Google Home). Un passage manqué (API arrêtée à cette minute) n'est pas rattrapé.
// Sans `ALARM_HOST` (`client` absent), le planning se règle mais rien ne sonne. Le volume de l'enceinte passe au maximum, le son tourne en boucle jusqu'à l'arrêt (bouton, ou ordre vocal à la Google Home) ou `MAX_RING_MS`. Une seule alarme à la fois : une nouvelle remplace celle en cours.
import { ALARM_SOUNDS, isSoundId, type AlarmSound } from '../lib/alarmSounds.ts'
import type { CastClient, CastSession } from '../lib/castClient.ts'
import type { DocStore } from '../lib/docStore.ts'
import { parisClock } from './acScheduleService.ts'

export type AlarmSlots = Record<string, number>

export interface AlarmsState {
  /** `ALARM_HOST` est donné : l'enceinte peut sonner. */
  configured: boolean
  slots: AlarmSlots
  sounds: AlarmSound[]
  /** Le son qui joue en ce moment, ou null. */
  ringing: number | null
}

/** Un créneau : une heure pleine ou une demi-heure. */
export const SLOT = /^([01]\d|2[0-3]):(00|30)$/
export const TICK_MS = 20_000
/** Une alarme sonne en boucle jusqu'à l'arrêt (bouton, ou « Ok Google, arrête ») ; par sécurité, elle s'arrête seule après ce temps. */
export const MAX_RING_MS = 30 * 60_000
// Le volume est mis au maximum pendant l'alarme, puis remis comme avant par le client ; le son recommence tant qu'on ne l'arrête pas.
const MEDIA = { contentType: 'audio/wav', streamType: 'BUFFERED', volume: 1, loop: true } as const

export class BadAlarmPatch extends Error {}
export class AlarmUnavailable extends Error {}

/** Le planning gardé, valeur par valeur : un créneau ou un son illisible est ignoré. */
export const readAlarmSlots = (store: DocStore): AlarmSlots => {
  let parsed: { slots?: unknown } | null
  try {
    parsed = JSON.parse(store.read()) as typeof parsed
  } catch {
    return {}
  }
  const slots: AlarmSlots = {}
  const raw = parsed?.slots
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [time, sound] of Object.entries(raw)) if (SLOT.test(time) && isSoundId(sound)) slots[time] = sound
  return slots
}

interface Options {
  /** L'enceinte ; null sans `ALARM_HOST`. */
  client: CastClient | null
  store: DocStore
  /** Le début de l'adresse des sons, vu de l'enceinte : `http://192.168.1.139:8083`. */
  mediaUrl: string
  now?: () => Date
  maxRingMs?: number
  log?: (message: string) => void
}

export const createAlarms = ({ client, store, mediaUrl, now = () => new Date(), maxRingMs = MAX_RING_MS, log = (message) => console.log(message) }: Options) => {
  let ringing: { sound: number; session: CastSession | null; timer: ReturnType<typeof setTimeout> } | null = null
  // Un ordre à la fois : un arrêt demandé pendant un lancement attend sa fin.
  let queue: Promise<unknown> = Promise.resolve()
  const queued = <T>(work: () => Promise<T>): Promise<T> => {
    const next = queue.then(work)
    queue = next.catch(() => undefined)
    return next
  }

  const end = (current: NonNullable<typeof ringing>) => {
    clearTimeout(current.timer)
    if (ringing === current) ringing = null
    current.session?.stop()
  }
  const state = (): AlarmsState => ({ configured: client !== null, slots: readAlarmSlots(store), sounds: ALARM_SOUNDS, ringing: ringing?.sound ?? null })

  const ring = (sound: number): Promise<AlarmsState> =>
    queued(async () => {
      if (!client) throw new AlarmUnavailable()
      if (ringing) end(ringing)
      const current: NonNullable<typeof ringing> = { sound, session: null, timer: setTimeout(() => end(current), maxRingMs) }
      current.timer.unref()
      ringing = current
      try {
        // Le son fini ou l'enceinte reprise par autre chose : l'alarme n'est plus en cours.
        current.session = await client.play(`${mediaUrl}/alarm/${sound}.wav`, 'Alarme', () => {
          clearTimeout(current.timer)
          if (ringing === current) ringing = null
        }, MEDIA)
      } catch (error) {
        clearTimeout(current.timer)
        if (ringing === current) ringing = null
        throw error
      }
      // Le délai maximal a pu passer pendant le lancement.
      if (ringing !== current) current.session.stop()
      return state()
    })

  // Ce qui a déjà sonné à cette minute (le tour passe trois fois par minute).
  let done = ''
  const tick = async () => {
    const { day, time } = parisClock(now())
    const sound = readAlarmSlots(store)[time]
    const key = `${day} ${time}`
    if (!client || sound === undefined || done === key) return
    done = key
    try {
      await ring(sound)
      log(`alarmes : ${time}, son ${sound}`)
    } catch {
      log(`alarmes : ${time}, l'enceinte n'a pas répondu`)
    }
  }

  return {
    tick,
    state,
    /**
     * Change des créneaux : `patch` associe une heure à un son (1 à 5) pour l'activer ou le changer, ou à null pour le couper. Un créneau ou un son
     * inconnu, ou un corps qui n'est pas un objet : `BadAlarmPatch`, rien n'est écrit.
     */
    update: (patch: unknown): AlarmsState => {
      if (!patch || typeof patch !== 'object' || Array.isArray(patch)) throw new BadAlarmPatch()
      const entries = Object.entries(patch)
      if (entries.length > 48 || entries.some(([time, sound]) => !SLOT.test(time) || (sound !== null && !isSoundId(sound)))) throw new BadAlarmPatch()
      const slots = readAlarmSlots(store)
      for (const [time, sound] of entries) if (sound === null) delete slots[time]
      else slots[time] = sound as number
      store.write(JSON.stringify({ slots }))
      return state()
    },
    /** Fait sonner l'enceinte tout de suite (essai) ; `AlarmUnavailable` sans enceinte, ou l'erreur du client si elle ne répond pas. */
    ring: (sound: number) => {
      if (!isSoundId(sound)) throw new BadAlarmPatch()
      return ring(sound)
    },
    // Pas dans la file : un lancement lent (enceinte débranchée) ferait attendre l'arrêt ; `ring` coupe sa session s'il n'est plus en cours une fois lancé.
    stop: async () => {
      if (ringing) end(ringing)
      return state()
    },
    start: () => {
      const timer = setInterval(() => void tick(), TICK_MS)
      timer.unref()
      return () => clearInterval(timer)
    },
  }
}

export type AlarmService = ReturnType<typeof createAlarms>
