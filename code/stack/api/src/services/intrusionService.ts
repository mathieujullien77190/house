// Le bouton « Intrusion » de Home : `PUT /intrusion {active}`, `GET /intrusion`. Activé, il fait sonner l'alarme d'intrusion sur l'enceinte Google Home (son 5, en boucle) et **allume à fond**
// toutes les lampes du pont Hue sauf celles de la volière (une lampe ou une pièce dont le nom contient « perruche » ou « volière ») : les lampes en couleur en **rouge**, les autres en blanc « Lumineux ».
// Pas de clignotement (le pont ne tient pas la cadence : voir `routes/CLAUDE.md`). **L'alarme et les lampes partent indépendamment** : une enceinte débranchée met du temps à répondre, elle ne retarde jamais les lampes.
// Les lampes injoignables sont ignorées. Un geste manuel, sauf la détection de mouvement du salon (`motionIntrusionService.ts`). L'état d'avant des lampes et des projecteurs est gardé dans le document `intrusion-alert` pendant l'intrusion : `recover()` les remet au démarrage si l'API a redémarré en pleine intrusion.
// Coupé (second appui, ou au bout de `MAX_MS`), il arrête l'alarme et remet chaque lampe comme elle était (allumée ou éteinte, luminosité, couleur ou blanc).
// L'état est en mémoire : un redémarrage de l'API laisse les lampes allumées (il ne peut pas les remettre), l'alarme s'arrête à la fin de son son ou de son délai maximal.
import { isAviary } from '../lib/aviary.ts'
import type { DocStore } from '../lib/docStore.ts'
import type { HueClient, HueLight, HueState } from '../lib/hueClient.ts'

/** L'alarme d'intrusion : le son 5 de `lib/alarmSounds.ts`. */
export const INTRUSION_SOUND = 5
/** Au plus 20 minutes, puis tout s'arrête et les lampes sont remises. */
export const MAX_MS = 20 * 60_000
/** Les projecteurs de caméras allumés avec les lampes (demande de l'utilisateur : seulement celui du pommier). */
export const INTRUSION_SPOTLIGHTS = ['pommier']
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
  /** Le document `intrusion-alert` `{since}` : le moment de la dernière intrusion, qui colore le fond des deux pages en rouge jusqu'à sa remise à zéro (réglage de House Sync). Absent : rien n'est gardé. */
  store?: DocStore | null
  /** Les projecteurs des caméras (`services/spotlightService.ts`) ; absents : aucun n'est allumé. */
  spotlights?: { list: () => Promise<{ camera: string; on: boolean | null }[]>; set: (camera: string, on: boolean) => Promise<unknown> } | null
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

export const createIntrusion = ({ hue, alarms, spotlights = null, store = null, now = Date.now, log = (message) => console.log(message) }: Options) => {
  let since: number | null = null
  let targets: Target[] = []
  /** Les projecteurs que l'intrusion a allumés (ils étaient éteints) : éteints à l'arrêt. */
  let lit: string[] = []
  let stopper: ReturnType<typeof setTimeout> | null = null
  /** Vrai : l'enceinte joue ; faux : elle n'a pas répondu ; null : pas encore de réponse (une enceinte débranchée met longtemps à répondre). */
  let alarm: boolean | null = null
  /** La remise en état de la dernière intrusion : un nouveau départ l'attend. */
  let cleaning: Promise<void> = Promise.resolve()

  const get = (): IntrusionState => ({ active: since !== null, since })

  /** Ce qu'il faut remettre (état d'avant des lampes, projecteurs allumés), gardé avec le fond rouge pour survivre à un redémarrage ; sans `restore` : plus rien à remettre. */
  const persist = (restore: boolean): void => {
    try {
      const doc: { since: number | null; restore?: { lights: { id: string; before: HueLight['state'] }[]; spotlights: string[] } } = { since: since ?? alert() }
      if (restore) doc.restore = { lights: targets.map((target) => ({ id: target.id, before: target.before })), spotlights: [...lit] }
      store?.write(JSON.stringify(doc))
    } catch {
      // Rien : l'alarme passe avant.
    }
  }

  /** Le moment (secondes) de la dernière intrusion non remise à zéro, ou null. */
  const alert = (): number | null => {
    try {
      const value = (JSON.parse(store?.read() ?? 'null') as { since?: unknown } | null)?.since
      return typeof value === 'number' ? value : null
    } catch {
      return null
    }
  }

  /** `siren: false` : lampes, projecteur et fond rouge, sans l'alarme sur l'enceinte. */
  const start = async ({ siren = true }: { siren?: boolean } = {}): Promise<IntrusionResult> => {
    if (since !== null) return { ...get(), lights: targets.length, alarm }
    await cleaning
    if (since !== null) return { ...get(), lights: targets.length, alarm }
    since = Math.floor(now() / 1000)
    alarm = null
    // Le fond rouge des pages : gardé jusqu'à sa remise à zéro (une écriture ratée ne gêne jamais l'alarme).
    persist(false)
    log('intrusion : alarme et lampes allumées')
    // L'alarme part de son côté : une enceinte débranchée met longtemps à répondre, les lampes n'attendent jamais.
    if (alarms && siren) void alarms.ring(INTRUSION_SOUND).then(() => (alarm = since !== null ? true : alarm), () => (alarm = false))
    else alarm = false
    // Le projecteur du pommier, avec les lampes (en même temps qu'elles) : seulement s'il était éteint (un projecteur déjà allumé le reste à l'arrêt).
    const spotlighting = (async (): Promise<void> => {
      if (!spotlights) return
      try {
        const states = await spotlights.list()
        lit = states.filter((state) => INTRUSION_SPOTLIGHTS.includes(state.camera) && state.on === false).map((state) => state.camera)
        persist(true)
        await Promise.all(lit.map((camera) => spotlights.set(camera, true).catch(() => undefined)))
        // Un arrêt demandé pendant ce temps : le projecteur qui vient de s'allumer est éteint tout de suite.
        if (since === null) await Promise.all(lit.splice(0).map((camera) => spotlights.set(camera, false).catch(() => undefined)))
      } catch {
        lit = []
      }
    })()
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
      persist(true)
      // Un ordre par lampe, tous ensemble ; une lampe muette ne gêne pas les autres.
      await Promise.all(
        targets.map((target) => hue?.setLight(target.id, target.color ? { on: true, bri: 254, hue: RED, sat: 254, transition: 0 } : { on: true, bri: 254, ct: BRIGHT_CT, transition: 0 }).catch(() => undefined)),
      )
      await spotlighting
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
    const unlit = lit
    targets = []
    lit = []
    alarm = false
    // L'arrêt de l'alarme n'est pas attendu : une enceinte muette ne retarde pas le bouton.
    void alarms?.stop().catch(() => undefined)
    // La remise des lampes se fait en tâche de fond (le bouton ne l'attend pas), toutes ensemble.
    cleaning = (async () => {
      await Promise.all([
        ...restored.map((target) => hue?.setLight(target.id, restoreOf(target.before)).catch(() => undefined)),
        ...unlit.map((camera) => spotlights?.set(camera, false).catch(() => undefined)),
      ])
      persist(false)
      log('intrusion : arrêtée, lampes remises')
    })()
    return { ...get(), lights: restored.length, alarm: false }
  }

  /** Au démarrage de l'API : une intrusion interrompue par un redémarrage (état gardé dans `intrusion-alert`) : remet les lampes et les projecteurs comme avant. Sans effet sinon. */
  const recover = async (): Promise<boolean> => {
    let restore: { lights?: { id: string; before: HueLight['state'] }[]; spotlights?: string[] } | undefined
    try {
      restore = (JSON.parse(store?.read() ?? 'null') as { restore?: typeof restore } | null)?.restore
    } catch {
      return false
    }
    if (!restore || since !== null) return false
    await Promise.all([
      ...(restore.lights ?? []).map((light) => hue?.setLight(light.id, restoreOf(light.before)).catch(() => undefined)),
      ...(restore.spotlights ?? []).map((camera) => spotlights?.set(camera, false).catch(() => undefined)),
    ])
    persist(false)
    log('intrusion : interrompue par un redémarrage, lampes remises')
    return true
  }

  return { get, alert, start, stop, recover }
}

export type Intrusion = ReturnType<typeof createIntrusion>
