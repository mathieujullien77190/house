// La lampe « Perruche » de la volière suit le soleil (demande de l'utilisateur) :
//  - le matin, 30 minutes avant le lever, elle s'allume à la luminosité minimale puis monte jusqu'à la pleine luminosité en 30 minutes ;
//  - le soir, 30 minutes après le coucher, elle descend jusqu'à l'extinction en 30 minutes.
// Le pont fait lui-même chaque transition (un seul ordre, l'API peut s'arrêter ensuite). Chaque événement a lieu une fois par jour (jours gardés dans le document `perruche-lamp` de `house_state`),
// un tour par minute, avec un rattrapage de 10 minutes si l'API était arrêtée à l'heure, jamais plus tard. Une lampe déjà dans l'état voulu (allumée le matin, éteinte le soir) n'est pas touchée.
// Le **détecteur de mouvement** de la cage (la règle « Capteur perruche », qui rallume la lampe au mouvement) n'est activé que **lorsque la lampe est effectivement éteinte** : de la fin de la
// descente du soir (coucher + 1 h) au début de la montée du matin (lever - 30 min) ; coupé le reste du temps (sinon un mouvement rallumerait la lampe pendant la descente).
// C'est une exception voulue à la règle « les automatisations ne touchent pas la volière » : seulement cette lampe et cette règle.
import type { DocStore } from '../lib/docStore.ts'
import type { HueClient } from '../lib/hueClient.ts'
import { sunTimes, type Position } from '../lib/sun.ts'

const DAY = 86400
/** L'identifiant de la lampe « Perruche » (celui de `CAMERA_LAMP` de la WebApp). */
export const PERRUCHE_LAMP = '26'
/** Le matin : le début de la montée, avant le lever. */
export const MORNING_LEAD_SECONDS = 30 * 60
/** Le soir : le début de la descente, après le coucher. */
export const EVENING_LAG_SECONDS = 30 * 60
/** La durée d'une montée ou d'une descente : 30 minutes (secondes, puis dixièmes de seconde pour le pont). */
export const RAMP_SECONDS = 30 * 60
export const RAMP_DECISECONDS = RAMP_SECONDS * 10
/** Passé ce délai après l'heure prévue, l'événement du jour est perdu. */
export const CATCH_UP_SECONDS = 10 * 60
/** Le blanc « Lumineux » (mireds). */
const BRIGHT_CT = 367
/** Le nom de la règle du détecteur de mouvement de la cage (sans casse). */
export const SENSOR_RULE = /capteur perruche/i

/** Le jour (UTC) qui contient `at` : la clé de « déjà fait aujourd'hui ». */
export const dayOf = (at: number): string => new Date(at * 1000).toISOString().slice(0, 10)

interface Stored {
  morning: string | null
  evening: string | null
}

interface Options {
  hue: Pick<HueClient, 'lights' | 'setLight'> | null
  /** Les règles du pont (`services/hueService.ts`) : pour couper ou activer le détecteur de mouvement de la cage. */
  automations?: { automations: () => Promise<{ id: string; name: string; enabled: boolean }[]>; setAutomation: (id: string, enabled: boolean) => Promise<unknown> } | null
  store: DocStore
  position: Position
  now?: () => number
  log?: (message: string) => void
}

/** La lampe est-elle effectivement éteinte à `at` : du coucher + 1 h (fin de la descente) au lever suivant - 30 min (début de la montée) ? Là où le soleil ne se couche pas ou ne se lève pas : non. */
export const lampIsOff = (at: number, position: Position): boolean => {
  const unixDay = Math.floor(at / DAY)
  for (const day of [unixDay - 1, unixDay]) {
    const today = sunTimes(day * DAY, position)
    const next = sunTimes((day + 1) * DAY, position)
    if (today && next && at >= today.set + EVENING_LAG_SECONDS + RAMP_SECONDS && at < next.rise - MORNING_LEAD_SECONDS) return true
  }
  return false
}

export const createPerrucheLamp = ({ hue, automations = null, store, position, now = () => Math.floor(Date.now() / 1000), log = (message) => console.log(message) }: Options) => {
  const read = (): Stored => {
    try {
      const parsed = JSON.parse(store.read()) as Partial<Stored>
      return { morning: typeof parsed.morning === 'string' ? parsed.morning : null, evening: typeof parsed.evening === 'string' ? parsed.evening : null }
    } catch {
      return { morning: null, evening: null }
    }
  }
  /** Ce que le détecteur de la cage a reçu au dernier ordre (null : pas encore su) : un ordre seulement au changement. */
  let sensorSet: boolean | null = null

  /** Un événement du jour : `due` est son heure, `key` le jour déjà fait ; rend vrai s'il vient d'être joué. */
  const play = async (due: number, key: 'morning' | 'evening', at: number): Promise<boolean> => {
    if (!hue || at < due || at > due + CATCH_UP_SECONDS || read()[key] === dayOf(due)) return false
    try {
      const lamp = (await hue.lights())[PERRUCHE_LAMP]
      // Le jour est marqué fait même si la lampe est déjà dans l'état voulu (elle n'est pas touchée), pour ne pas réessayer chaque minute.
      if (lamp && lamp.state.reachable) {
        if (key === 'morning' && !lamp.state.on) {
          await hue.setLight(PERRUCHE_LAMP, { on: true, bri: 1, ct: BRIGHT_CT, transition: 0 })
          await hue.setLight(PERRUCHE_LAMP, { bri: 254, transition: RAMP_DECISECONDS })
          log('lever du soleil : la lampe Perruche monte doucement (30 min)')
        } else if (key === 'evening' && lamp.state.on) {
          await hue.setLight(PERRUCHE_LAMP, { on: false, transition: RAMP_DECISECONDS })
          log('coucher du soleil : la lampe Perruche descend doucement (30 min)')
        }
      }
    } catch {
      // Pont muet : retenté au tour suivant, dans la limite du rattrapage.
      return false
    }
    store.write(JSON.stringify({ ...read(), [key]: dayOf(due) }))
    return true
  }

  /** Le détecteur de mouvement de la cage : activé seulement quand la lampe est éteinte. */
  const syncSensor = async (at: number): Promise<void> => {
    if (!automations) return
    const wanted = lampIsOff(at, position)
    if (sensorSet === wanted) return
    try {
      const rule = (await automations.automations()).find((entry) => SENSOR_RULE.test(entry.name))
      if (rule && rule.enabled !== wanted) {
        await automations.setAutomation(rule.id, wanted)
        log(`détecteur de la cage : ${wanted ? 'activé (lampe éteinte)' : 'coupé (lampe allumée ou en cours)'}`)
      }
      sensorSet = wanted
    } catch {
      // Pont muet : retenté au tour suivant.
    }
  }

  /** Un tour : l'événement du matin, celui du soir, le détecteur. Rend vrai si une montée ou une descente vient d'être lancée. */
  const tick = async (): Promise<boolean> => {
    const at = now()
    const times = sunTimes(Math.floor(at / DAY) * DAY, position)
    let played = false
    if (times) {
      played = (await play(times.rise - MORNING_LEAD_SECONDS, 'morning', at)) || played
      played = (await play(times.set + EVENING_LAG_SECONDS, 'evening', at)) || played
    }
    await syncSensor(at)
    return played
  }

  const start = (): (() => void) => {
    const timer = setInterval(() => void tick().catch(() => undefined), 60_000)
    timer.unref()
    return () => clearInterval(timer)
  }

  return { tick, start }
}

export type PerrucheLamp = ReturnType<typeof createPerrucheLamp>
