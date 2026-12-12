// Le bouton « Intrusion » de Home : `PUT /intrusion {active}`, `GET /intrusion`. Activé, il fait sonner l'alarme d'intrusion sur l'enceinte Google Home (son 5, en boucle) et **allume à fond**
// toutes les lampes du pont Hue sauf celles de la volière (une lampe ou une pièce dont le nom contient « perruche » ou « volière ») : les lampes en couleur en **rouge**, les autres en blanc « Lumineux ».
// Pas de clignotement (le pont ne tient pas la cadence : voir `routes/CLAUDE.md`). **L'alarme et les lampes partent indépendamment** : une enceinte débranchée met du temps à répondre, elle ne retarde jamais les lampes.
// Les lampes injoignables sont ignorées. Un geste manuel, jamais lancé par une automatisation.
// Coupé (second appui, ou au bout de `MAX_MS`), il arrête l'alarme et remet chaque lampe comme elle était (allumée ou éteinte, luminosité, couleur ou blanc).
// L'état est en mémoire : un redémarrage de l'API laisse les lampes allumées (il ne peut pas les remettre), l'alarme s'arrête à la fin de son son ou de son délai maximal.
import { isAviary } from '../lib/aviary.ts'
import type { HueClient, HueLight, HueState } from '../lib/hueClient.ts'

/** L'alarme d'intrusion : le son 5 de `lib/alarmSounds.ts`. */
export const INTRUSION_SOUND = 5
/** Au plus 20 minutes, puis tout s'arrête et les lampes sont remises. */
export const MAX_MS = 20 * 60_000
/** Le blanc « Lumineux » de l'appli Hue (mireds). */
const BRIGHT_CT = 367
/** Le rouge des lampes en couleur (teinte du pont). */
const RED = 0

export interface IntrusionState {
  active: boolean
  /** Le début (secondes depuis 1970) ; null si arrêtée. */
  since: number | null
}

export interface IntrusionResult extends IntrusionState {
  /** Lampes allumées. */
  lights: number
  /** L'alarme sonne-t-elle ? null : l'enceinte n'a pas encore répondu (elle part de son côté). */
  alarm: boolean | null
}

interface Target {
  id: string
  color: boolean
  before: HueLight['state']
}

interface Options {
  hue: Pick<HueClient, 'lights' | 'groups' | 'setLight'> | null
  alarms: { ring: (sound: number) => Promise<unknown>; stop: () => Promise<unknown> } | null
  now?: () => number
  log?: (message: string) => void
}

/** Ce qu'il faut envoyer pour remettre une lampe comme avant. */
export const restoreOf = (before: HueLight['state']): HueState => {
  if (!before.on) return { on: false, transition: 4 }
  const state: HueState = { on: true, bri: before.bri, transition: 4 }
  if (before.colormode === 'ct' && before.ct !== undefined) state.ct = before.ct
  else if (before.colormode === 'hs' && before.hue !== undefined) Object.assign(state, { hue: before.hue, sat: before.sat })
  else if (before.colormode === 'xy' && before.xy) state.xy = before.xy
  return state
}

export const createIntrusion = ({ hue, alarms, now = Date.now, log = (message) => console.log(message) }: Options) => {
  let since: number | null = null
  let targets: Target[] = []
  let stopper: ReturnType<typeof setTimeout> | null = null
  /** Vrai : l'enceinte joue ; faux : elle n'a pas répondu ; null : pas encore de réponse (une enceinte débranchée met longtemps à répondre). */
  let alarm: boolean | null = null
  /** La remise en état de la dernière intrusion : un nouveau départ l'attend. */
  let cleaning: Promise<void> = Promise.resolve()

  const get = (): IntrusionState => ({ active: since !== null, since })

  const start = async (): Promise<IntrusionResult> => {
    if (since !== null) return { ...get(), lights: targets.length, alarm }
    await cleaning
    if (since !== null) return { ...get(), lights: targets.length, alarm }
    since = Math.floor(now() / 1000)
    alarm = null
    log('intrusion : alarme et lampes allumées')
    // L'alarme part de son côté : une enceinte débranchée met longtemps à répondre, les lampes n'attendent jamais.
    if (alarms) void alarms.ring(INTRUSION_SOUND).then(() => (alarm = since !== null ? true : alarm), () => (alarm = false))
    else alarm = false
    if (hue) {
      try {
        const [lights, rooms] = await Promise.all([hue.lights(), hue.groups()])
        // Une lampe de la volière : son nom, ou celui d'une pièce qui la contient.
        const aviary = new Set(Object.values(rooms).filter((room) => isAviary(room.name)).flatMap((room) => room.lights))
        targets = Object.entries(lights)
          .filter(([id, light]) => light.state.reachable && !aviary.has(id) && !isAviary(light.name))
          .map(([id, light]) => ({ id, color: /color light/i.test(light.type ?? '') && !/temperature/i.test(light.type as string), before: light.state }))
      } catch {
        targets = []
      }
    }
    // Un arrêt demandé pendant la préparation : rien ne s'allume.
    if (since !== null) {
      // Un ordre par lampe, tous ensemble ; une lampe muette ne gêne pas les autres.
      await Promise.all(
        targets.map((target) => hue?.setLight(target.id, target.color ? { on: true, bri: 254, hue: RED, sat: 254, transition: 0 } : { on: true, bri: 254, ct: BRIGHT_CT, transition: 0 }).catch(() => undefined)),
      )
      stopper = setTimeout(() => void stop(), MAX_MS)
      stopper.unref()
    }
    return { ...get(), lights: targets.length, alarm }
  }

  const stop = async (): Promise<IntrusionResult> => {
    if (since === null) return { ...get(), lights: 0, alarm: false }
    since = null
    if (stopper) clearTimeout(stopper)
    stopper = null
    const restored = targets
    targets = []
    alarm = false
    // L'arrêt de l'alarme n'est pas attendu : une enceinte muette ne retarde pas le bouton.
    void alarms?.stop().catch(() => undefined)
    // La remise des lampes se fait en tâche de fond (le bouton ne l'attend pas), toutes ensemble.
    cleaning = (async () => {
      await Promise.all(restored.map((target) => hue?.setLight(target.id, restoreOf(target.before)).catch(() => undefined)))
      log('intrusion : arrêtée, lampes remises')
    })()
    return { ...get(), lights: restored.length, alarm: false }
  }

  return { get, start, stop }
}

export type Intrusion = ReturnType<typeof createIntrusion>
