// L'entrée, dehors : la lampe « Entrée dehors » et celle du sas s'éteignent 10 minutes après leur allumage, quelle que soit la façon de les
// allumer. La nuit, un mouvement vu par le détecteur Hue de dehors (« motion exterieur ») relance ce compte (leur allumage, ce sont les règles
// du pont : `../../docs/hue.md`) et allume le projecteur de la caméra « pommier », que la caméra éteint d'elle-même. Le pont ne sait ni
// commander une caméra ni compter ces 10 minutes (sa règle `ddx` sur une pièce ne se déclenche pas).
// Une ouverture du portail, du portillon ou d'une des deux portes d'entrée (détecteurs Zigbee) fait de même la nuit (`welcome`) : sans règle du pont,
// ce service allume lui-même les lampes comme les règles du détecteur (blanc, ou rose si le night club est activé).
import type { HueClient } from '../lib/hueClient.ts'
import type { DocStore } from '../lib/docStore.ts'
import type { SpotlightService } from './spotlightService.ts'
import { NIGHT_CLUB_LIGHT } from './nightClubService.ts'

export const ENTRANCE = { sensor: '57', daylight: '1', nightClub: '63', lamps: ['2', NIGHT_CLUB_LIGHT], camera: 'pommier', holdMs: 10 * 60_000, tickMs: 3000 }

/** Les détecteurs d'ouverture dont l'ouverture allume l'entrée. */
export const ENTRANCE_OPENINGS = ['portail', 'portillon', 'porte-entree', 'porte-sas']

interface Options {
  hue: Pick<HueClient, 'sensors' | 'lights' | 'setLight'>
  spotlights: Pick<SpotlightService, 'set'> | null
  /** Garde les heures d'extinction : un redémarrage ne laisse rien allumé. */
  store: DocStore
  /** Vrai tant qu'une intrusion tient les lumières allumées. */
  held?: () => boolean
  now?: () => number
}

export const createEntrance = ({ hue, spotlights, store, held = () => false, now = Date.now }: Options) => {
  /** Quand éteindre chacun (identifiant de lampe) ; absent : éteint ou pas encore compté. */
  const read = (): Record<string, number> => {
    try {
      return JSON.parse(store.read()) as Record<string, number>
    } catch {
      return {}
    }
  }
  let wasMoving = false
  const tick = async (): Promise<void> => {
    if (held()) return
    const [sensors, lights] = await Promise.all([hue.sensors(), hue.lights()])
    const night = sensors[ENTRANCE.daylight]?.state.daylight === false
    const moving = night && sensors[ENTRANCE.sensor]?.state.presence === true
    const before = read()
    const after: Record<string, number> = {}
    for (const id of ENTRANCE.lamps) {
      if (lights[id]?.state.on !== true) continue
      if (moving || before[id] === undefined) after[id] = now() + ENTRANCE.holdMs
      else if (now() >= before[id]) await hue.setLight(id, { on: false })
      else after[id] = before[id]
    }
    if (JSON.stringify(after) !== JSON.stringify(before)) store.write(JSON.stringify(after))
    // Au début d'un mouvement seulement : la caméra n'est pas interrogée en boucle.
    const started = moving && !wasMoving
    wasMoving = moving
    if (started && spotlights) await spotlights.set(ENTRANCE.camera, true)
  }
  /** Une ouverture de l'entrée, la nuit : les lampes s'allument (10 minutes) avec le projecteur, comme pour un mouvement. */
  const welcome = async (): Promise<void> => {
    if (held()) return
    const sensors = await hue.sensors()
    if (sensors[ENTRANCE.daylight]?.state.daylight !== false) return
    const pink = (sensors[ENTRANCE.nightClub]?.state as { status?: number } | undefined)?.status === 1
    const off: Record<string, number> = {}
    for (const id of ENTRANCE.lamps) {
      await hue.setLight(id, id === NIGHT_CLUB_LIGHT ? { on: true, bri: 254, ...(pink ? { hue: 58000, sat: 230 } : { ct: 366 }) } : { on: true, bri: 254 })
      off[id] = now() + ENTRANCE.holdMs
    }
    store.write(JSON.stringify({ ...read(), ...off }))
    if (spotlights) await spotlights.set(ENTRANCE.camera, true)
  }
  let running = false
  return {
    tick,
    welcome,
    start: (): (() => void) => {
      const timer = setInterval(() => {
        if (running) return
        running = true
        tick()
          .catch((error: unknown) => console.error('entrance', error instanceof Error ? error.message : error))
          .finally(() => (running = false))
      }, ENTRANCE.tickMs)
      timer.unref()
      return () => clearInterval(timer)
    },
  }
}
