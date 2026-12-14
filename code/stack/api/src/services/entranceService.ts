// L'entrée, dehors : la lampe « Entrée dehors » et celle du sas s'éteignent 10 minutes après leur allumage, quelle que soit la façon de les
// allumer. Le pont ne sait ni commander une caméra ni compter ces 10 minutes (sa règle `ddx` sur une pièce ne se déclenche pas).
// Une ouverture (détecteurs Zigbee) allume aussi la nuit (`welcome`), sans règle du pont : ce qu'elle allume est dans `DOORS` (« Entrée dehors » en
// blanc, ou en rose si le night club est activé). La fermeture d'une porte (`farewell`) éteint 2 minutes après ce qu'elle avait allumé.
// La lampe « Entrée » (dans la maison) n'est éteinte que si c'est une porte qui l'a allumée : elle n'a pas la règle des 10 minutes.
import type { HueClient } from '../lib/hueClient.ts'
import type { DocStore } from '../lib/docStore.ts'
import type { SpotlightService } from './spotlightService.ts'
import { NIGHT_CLUB_LIGHT } from './nightClubService.ts'

export const ENTRANCE = { daylight: '1', nightClub: '63', lamps: ['2', NIGHT_CLUB_LIGHT], hall: '14', camera: 'pommier', holdMs: 10 * 60_000, closedMs: 2 * 60_000, tickMs: 3000 }

interface Door {
  lamps: string[]
  spotlight: boolean
  /** La fermeture rallume ces lampes (et le projecteur) pour `closedMs`, même en absence. */
  relight?: string[]
  /** Ces lampes restent allumées (la nuit) tant que l'ouverture reste ouverte. */
  keeps?: string[]
}

const [SAS, OUTSIDE] = ENTRANCE.lamps

/** Ce qu'allume chaque détecteur d'ouverture. */
export const DOORS: Record<string, Door> = {
  // Le portail se referme souvent derrière la voiture qui part : dehors s'éclaire 2 minutes.
  portail: { lamps: [OUTSIDE], spotlight: true, relight: [OUTSIDE], keeps: [OUTSIDE] },
  portillon: { lamps: [OUTSIDE], spotlight: true, keeps: [OUTSIDE] },
  'porte-entree': { lamps: [OUTSIDE, ENTRANCE.hall], spotlight: true, keeps: [OUTSIDE] },
  'porte-sas': { lamps: [SAS], spotlight: false },
}

/** L'heure d'extinction du projecteur, rangée avec celles des lampes. */
const SPOT = 'projecteur'

interface Options {
  hue: Pick<HueClient, 'sensors' | 'lights' | 'setLight'>
  spotlights: Pick<SpotlightService, 'set'> | null
  /** Garde les heures d'extinction : un redémarrage ne laisse rien allumé. */
  store: DocStore
  /** Vrai tant qu'une intrusion tient les lumières allumées. */
  held?: () => boolean
  /** Les détecteurs d'ouverture ouverts en ce moment. */
  stillOpen?: () => string[]
  now?: () => number
}

export const createEntrance = ({ hue, spotlights, store, held = () => false, stillOpen = () => [], now = Date.now }: Options) => {
  /** Quand éteindre chacun (identifiant de lampe) ; absent : éteint ou pas encore compté. */
  const read = (): Record<string, number> => {
    try {
      return JSON.parse(store.read()) as Record<string, number>
    } catch {
      return {}
    }
  }
  // Un tour, une ouverture et une fermeture écrivent le même document : l'un après l'autre.
  let queue: Promise<unknown> = Promise.resolve()
  const serial = <T>(job: () => Promise<T>): Promise<T> => {
    const next = queue.then(job, job)
    queue = next.catch(() => undefined)
    return next
  }
  const turn = async (): Promise<void> => {
    if (held()) return
    const lights = await hue.lights()
    const before = read()
    let keep = stillOpen().flatMap((id) => DOORS[id]?.keeps ?? [])
    if (keep.length > 0 && (await hue.sensors())[ENTRANCE.daylight]?.state.daylight !== false) keep = []
    const after: Record<string, number> = {}
    for (const id of [...ENTRANCE.lamps, ENTRANCE.hall]) {
      // La lampe de la maison n'est comptée que si une porte l'a allumée.
      const hall = id === ENTRANCE.hall
      if (lights[id]?.state.on !== true || (hall && before[id] === undefined)) continue
      if (keep.includes(id) || (!hall && before[id] === undefined)) after[id] = now() + ENTRANCE.holdMs
      else if (now() >= before[id]) await hue.setLight(id, { on: false })
      else after[id] = before[id]
    }
    if (before[SPOT] !== undefined) {
      if (now() < before[SPOT]) after[SPOT] = before[SPOT]
      else if (spotlights) await spotlights.set(ENTRANCE.camera, false)
    }
    if (JSON.stringify(after) !== JSON.stringify(before)) store.write(JSON.stringify(after))
  }
  /** La lampe allumée à fond : celle de dehors en blanc, ou en rose si le night club est activé. */
  const look = (id: string, sensors: Awaited<ReturnType<typeof hue.sensors>>) => {
    const pink = (sensors[ENTRANCE.nightClub]?.state as { status?: number } | undefined)?.status === 1
    return { on: true, bri: 254, ...(id !== NIGHT_CLUB_LIGHT ? {} : pink ? { hue: 58000, sat: 230 } : { ct: 366 }) }
  }
  /** Une ouverture, la nuit : ce que dit `DOORS` s'allume (10 minutes tant que rien ne se referme). */
  const open = async (door: Door): Promise<void> => {
    if (held()) return
    const sensors = await hue.sensors()
    if (sensors[ENTRANCE.daylight]?.state.daylight !== false) return
    const lights = door.lamps.includes(ENTRANCE.hall) ? await hue.lights() : {}
    const before = read()
    const off: Record<string, number> = {}
    for (const id of door.lamps) {
      // Déjà allumée à la main : elle reste aux gens de la maison.
      if (id === ENTRANCE.hall && before[id] === undefined && lights[id]?.state.on === true) continue
      await hue.setLight(id, look(id, sensors))
      off[id] = now() + ENTRANCE.holdMs
    }
    const next = { ...read(), ...off }
    // Rouvert avant l'extinction : le projecteur ne doit plus être coupé à l'heure prévue.
    if (door.spotlight) delete next[SPOT]
    store.write(JSON.stringify(next))
    if (door.spotlight && spotlights) await spotlights.set(ENTRANCE.camera, true)
  }
  /** Une porte se referme : ce qu'elle a allumé s'éteint 2 minutes après (`closedMs`). */
  const close = async (door: Door): Promise<void> => {
    if (held()) return
    const relit: string[] = []
    if (door.relight) {
      const sensors = await hue.sensors()
      if (sensors[ENTRANCE.daylight]?.state.daylight === false) {
        for (const id of door.relight) {
          await hue.setLight(id, look(id, sensors))
          relit.push(id)
        }
        if (door.spotlight && spotlights) await spotlights.set(ENTRANCE.camera, true)
      }
    }
    const next = read()
    const lit = [...new Set([...relit, ...door.lamps.filter((id) => next[id] !== undefined)])]
    if (lit.length === 0) return
    const at = now() + ENTRANCE.closedMs
    for (const id of lit) next[id] = at
    if (door.spotlight) next[SPOT] = at
    store.write(JSON.stringify(next))
  }
  const tick = (): Promise<void> => serial(turn)
  const welcome = (id: string): Promise<void> => serial(async () => (DOORS[id] ? open(DOORS[id]) : undefined))
  const farewell = (id: string): Promise<void> => serial(async () => (DOORS[id] ? close(DOORS[id]) : undefined))
  let running = false
  return {
    tick,
    welcome,
    farewell,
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
