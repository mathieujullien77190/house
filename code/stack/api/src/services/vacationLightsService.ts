// La simulation de présence de l'anti-voleur (un interrupteur à part, indépendant du mode vacances) : tant qu'il est activé, quelques pièces s'allument à heures de soleil pour faire croire qu'il y a du monde.
//   Soir : 1 h après le coucher du soleil, la cuisine 2 h, puis la salle de bain 1 h, puis la chambre Matou 1 h.
//   Matin : la salle de bain 1 h, jusqu'au lever du soleil (de 1 h avant le lever à l'heure du lever).
// Un tour par minute : on calcule l'état voulu de chaque pièce (allumée ou non) et on n'envoie un ordre qu'au CHANGEMENT (jamais de rafale, un redémarrage de l'API ne rallume rien tout seul
// d'une pièce qu'on n'avait pas allumée). À la coupure de l'anti-voleur, les pièces que cette simulation avait allumées sont éteintes au tour suivant. Un ordre raté est retenté au tour suivant.
// Les pièces sont trouvées par leur nom dans le pont Hue (Cuisine, SdB ou salle de bain, Chambre Matou) ; une pièce introuvable est ignorée. Jamais la volière.
import { sunTimes, type Position } from '../lib/sun.ts'
import type { HueState } from '../lib/hueClient.ts'
import type { RoomDto } from './hueService.ts'

const HOUR = 3600
const DAY = 86400
const TICK_MS = 60_000

/** Les pièces de la simulation et le motif de leur nom dans le pont. */
export const PRESENCE_ROOMS = { kitchen: /^cuisine$/i, bathroom: /salle de bain|^sdb$/i, matou: /chambre matou/i } as const
type PresenceRoom = keyof typeof PRESENCE_ROOMS

/** Les créneaux : `from` le coucher (`set`) ou le lever (`rise`) du soleil, début et fin en secondes après cet instant. */
export const PRESENCE_SLOTS: { room: PresenceRoom; from: 'set' | 'rise'; start: number; end: number }[] = [
  { room: 'kitchen', from: 'set', start: HOUR, end: 3 * HOUR },
  { room: 'bathroom', from: 'set', start: 3 * HOUR, end: 4 * HOUR },
  { room: 'matou', from: 'set', start: 4 * HOUR, end: 5 * HOUR },
  { room: 'bathroom', from: 'rise', start: -HOUR, end: 0 },
]

/** Les pièces qui doivent être allumées à cet instant (secondes depuis 1970) ; la veille compte, un créneau du soir pouvant finir après minuit. */
export const presenceWanted = (at: number, position: Position): Record<PresenceRoom, boolean> => {
  const wanted: Record<PresenceRoom, boolean> = { kitchen: false, bathroom: false, matou: false }
  for (let day = Math.floor(at / DAY) - 1; day <= Math.floor(at / DAY) + 1; day += 1) {
    const times = sunTimes(day * DAY, position)
    if (!times) continue
    for (const slot of PRESENCE_SLOTS) {
      const base = times[slot.from]
      if (at >= base + slot.start && at < base + slot.end) wanted[slot.room] = true
    }
  }
  return wanted
}

interface Options {
  hue: { list: () => Promise<RoomDto[]>; setRoom: (id: string, state: HueState) => Promise<unknown> } | null
  position: Position
  /** L'anti-voleur : activé, la présence est simulée. */
  antiTheft: { get: () => { enabled: boolean } }
  now?: () => number
  log?: (message: string) => void
}

export const createVacationLights = ({ hue, position, antiTheft, now = () => Math.floor(Date.now() / 1000), log = (message) => console.log(message) }: Options) => {
  // Ce que la simulation a envoyé à chaque pièce (faux au départ : rien n'est allumé par elle).
  const applied: Record<PresenceRoom, boolean> = { kitchen: false, bathroom: false, matou: false }
  const tick = async (): Promise<void> => {
    if (!hue) return
    const wanted = antiTheft.get().enabled ? presenceWanted(now(), position) : { kitchen: false, bathroom: false, matou: false }
    const changes = (Object.keys(wanted) as PresenceRoom[]).filter((room) => wanted[room] !== applied[room])
    if (changes.length === 0) return
    const rooms = await hue.list().catch(() => [])
    for (const key of changes) {
      const room = rooms.find((candidate) => PRESENCE_ROOMS[key].test(candidate.name))
      if (!room) {
        // Pièce introuvable (ou pont muet) : rien à faire, on ne réessaie pas à chaque tour pour une pièce qui n'existe pas.
        if (rooms.length > 0) applied[key] = wanted[key]
        continue
      }
      try {
        await hue.setRoom(room.id, { on: wanted[key] })
        applied[key] = wanted[key]
        log(`mode vacances : ${room.name} ${wanted[key] ? 'allumée' : 'éteinte'} (présence simulée)`)
      } catch {
        log(`mode vacances : ${room.name} n'a pas répondu, nouvel essai au prochain tour`)
      }
    }
  }
  return {
    tick,
    start: () => {
      setInterval(() => void tick(), TICK_MS).unref()
    },
  }
}

export type VacationLights = ReturnType<typeof createVacationLights>
