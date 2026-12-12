import type { PlanLamp } from '@house/ui'
import type { AcUnit, BoxState, CameraRow, EventRow, HueSensor, DeskState, FridgeState, PlugState, ShutterInfo } from '@/types'
import { claudeKindOf } from '@/lib/claudeFlag'
import { isClipShown } from '@/lib/clipShown'
import { LAMP_FIXTURES } from './constants'
import { lampPlace } from './lighting'
import { closedOf, SHUTTER_KEYS } from './shutters'
import type { Reach, SceneLamp } from './types'
import type { MotionWarning } from './warnings'

/**
 * Le warning de chaque caméra qui a vu du mouvement (de jour comme de nuit) et dont le **dernier** clip n'est **pas encore lu** (sur aucun appareil), celui qu'un clic ouvre
 * (les événements arrivent du plus récent au plus ancien) : regarder le dernier clip enlève le warning, même si des clips plus anciens restent non lus. Sa couleur est celle de ce clip : celle de sa catégorie s'il est repéré par Claude (`claudeKindOf`, même bleu ou vert : humain, oiseau, chat, autre animal, autre), violet pour des yeux (étiquette `eyes`), orange sinon.
 * Ni pluie ni feuillage (bleu, vert). Pas de warning pour une caméra dont le mode pluie ou vent s'applique en ce moment (`rain` de `GET /direct` autre que `off` dans `cameras`) :
 * elle voit bouger gouttes et feuillages. Les autres caméras gardent leurs warnings, quel que soit le temps. Seuls les clips montrables comptent (`isClipShown` : regardés par Claude,
 * ou qu'il ne regardera pas ; `now` en secondes) : pas de warning pour un clip qui peut encore être supprimé vide.
 */
export const motionKindsOf = (events: EventRow[], cameras: CameraRow[] = [], now = Date.now() / 1000): Record<string, MotionWarning> => {
  const kinds: Record<string, MotionWarning> = {}
  // Les caméras dont le dernier clip a été vu : plus rien à signaler, ses clips plus anciens ne comptent pas.
  const seen = new Set<string>()
  const quiet = new Set(cameras.filter((camera) => camera.rain !== undefined && camera.rain !== 'off').map((camera) => camera.camera))
  for (const event of events) {
    if (kinds[event.camera] || seen.has(event.camera) || quiet.has(event.camera) || !isClipShown(event, now)) continue
    // Un clip effacé (ou jamais copié) ne pourra pas être lu : pas de warning, sauf pour un mouvement en cours (montré seulement sur les caméras que Claude ne regarde pas).
    if (event.clip === null && event.ended_at !== null) continue
    const flagged = claudeKindOf(event)
    if (!flagged && (event.label === 'rain' || event.label === 'foliage')) continue
    if (event.read === true) {
      seen.add(event.camera)
      continue
    }
    kinds[event.camera] = { kind: flagged ?? (event.label === 'eyes' ? 'eyes' : 'motion'), id: event.id }
  }
  return kinds
}

/** L'état de chaque clim : en marche, à l'arrêt, ou inconnu (pas encore lue, injoignable). */
export const acPowersOf = (units: AcUnit[] | null): Record<string, boolean | null> =>
  Object.fromEntries((units ?? []).map((unit) => [unit.id, unit.reachable ? unit.power : null]))

/**
 * La température de chaque endroit, par identifiant, inconnue (null) si l'appareil ne répond pas : la pièce de chaque clim d'après sa clim, la salle de bain d'après le détecteur
 * Hue 60, et la cage à perruches d'après les détecteurs 54 et 57 (celui dont le nom contient « ext » est le dehors, l'autre le dedans).
 */
export const temperaturesOf = (units: AcUnit[] | null, sensors: HueSensor[]): Record<string, number | null> => {
  const from = (pick: (sensor: HueSensor) => boolean): number | null => sensors.find((sensor) => pick(sensor) && sensor.reachable)?.temperature ?? null
  const cage = (sensor: HueSensor): boolean => sensor.id === '54' || sensor.id === '57'
  const outside = (sensor: HueSensor): boolean => sensor.name.toLowerCase().includes('ext')
  return {
    ...Object.fromEntries((units ?? []).map((unit) => [unit.id, unit.reachable ? unit.roomTemp : null])),
    sdb: from((sensor) => sensor.id === '60'),
    // Le dehors, d'après le groupe extérieur de la pompe à chaleur (la première clim qui répond et le donne).
    outside: (units ?? []).find((unit) => unit.reachable && typeof unit.outsideTemp === 'number')?.outsideTemp ?? null,
    'cage-in': from((sensor) => cage(sensor) && !outside(sensor)),
    'cage-out': from((sensor) => cage(sensor) && outside(sensor)),
  }
}

/**
 * Le signal WiFi (dBm) de chaque appareil de la scène qui en a un : chaque clim (`rssi` de `/ac`, null injoignable), la prise du radiateur (`rssi` de `/plug`, null sans prise ou
 * sans mesure) le Freebox Player (l'appareil de la box dont le nom contient « Player », d'après les stations WiFi de la box ; absent s'il n'est pas sur le WiFi : pas de barres) et les deux cartes ESP32 du bureau (`esp-shutters`, `esp-servos`, appareils de la box dont le nom commence par `esp32` ; null si la box les connaît sans signal).
 */
export const signalsOf = (units: AcUnit[] | null, plug: PlugState | null, box: BoxState | undefined): Record<string, number | null> => {
  const player = box?.devices.find((device) => device.name.toLowerCase().includes('player') && typeof device.signal === 'number')?.signal
  // Les deux cartes ESP32 (appareils de la box dont le nom commence par `esp32`) : celle des volets porte « volet » dans son nom, l'autre est celle des servos. Trouvée sans signal (hors ligne) : barres grises.
  const esp = (box?.devices ?? []).filter((device) => device.name.toLowerCase().startsWith('esp32'))
  const shutters = esp.find((device) => device.name.toLowerCase().includes('volet'))
  const servos = esp.find((device) => device !== shutters)
  const dbmOf = (device: { signal?: number | null }): number | null => (typeof device.signal === 'number' ? device.signal : null)
  // Le répéteur WiFi (appareil de la box nommé `repeteur-relais-chauffage`).
  const extender = box?.devices.find((device) => device.name.toLowerCase() === 'repeteur-relais-chauffage')
  return {
    ...(extender ? { extender: dbmOf(extender) } : {}),
    ...Object.fromEntries((units ?? []).map((unit) => [unit.id, unit.reachable ? (unit.rssi ?? null) : null])),
    plug: plug && plug.rssi < 0 ? plug.rssi : null,
    ...(typeof player === 'number' ? { player } : {}),
    ...(shutters ? { 'esp-shutters': dbmOf(shutters) } : {}),
    ...(servos ? { 'esp-servos': dbmOf(servos) } : {}),
  }
}

/**
 * Ce que la box relie et qui répond (`on`), répond à l'arrêt (`off`, une clim éteinte) ou ne répond pas (`down`), pour les traits de la box en vue Matrix : chaque clim (`ac:<id>`, `reachable` de `/ac`), le radiateur de la cage (`plug` : la prise
 * a répondu) et les deux cartes ESP32 (`esp-shutters`, `esp-servos` : l'appareil de la box est actif ; absent de la box : faux).
 */
export const reachOf = (units: AcUnit[] | null, plug: PlugState | null, box: BoxState | undefined, fridge: FridgeState | null = null, desk: DeskState | null = null): Record<string, Reach> => {
  const esp = (box?.devices ?? []).filter((device) => device.name.toLowerCase().startsWith('esp32'))
  const shutters = esp.find((device) => device.name.toLowerCase().includes('volet'))
  const servos = esp.find((device) => device !== shutters)
  return {
    // Une clim répond en marche (`on`) ou à l'arrêt (`off`), ou pas du tout (`down`).
    ...Object.fromEntries((units ?? []).map((unit) => [`ac:${unit.id}`, !unit.reachable ? 'down' : unit.power ? 'on' : 'off'])),
    plug: plug !== null ? 'on' : 'down',
    // La prise du frigo (`/fridge`) a répondu.
    fridge: fridge !== null ? 'on' : 'down',
    // La prise du bureau (`/desk`) a répondu.
    desk: desk !== null ? 'on' : 'down',
    // Le portable de la table basse (appareil de la box nommé `pc-portable`, sur le WiFi).
    laptop: (box?.devices ?? []).some((device) => device.name.toLowerCase() === 'pc-portable' && device.active) ? 'on' : 'down',
    // Le téléphone de la table ronde (appareil de la box nommé `Core-M6`, sur le WiFi).
    phone: (box?.devices ?? []).some((device) => device.name.toLowerCase().includes('core-m6') && device.active) ? 'on' : 'down',
    // L'enceinte Google Home (appareil de la box nommé `google-home`), sur le WiFi.
    'google-home': (box?.devices ?? []).some((device) => device.name.toLowerCase().includes('google') && device.active) ? 'on' : 'down',
    // Le répéteur WiFi (appareil de la box nommé `repeteur-relais-chauffage`).
    extender: (box?.devices ?? []).some((device) => device.name.toLowerCase() === 'repeteur-relais-chauffage' && device.active) ? 'on' : 'down',
    'esp-shutters': shutters?.active === true ? 'on' : 'down',
    'esp-servos': servos?.active === true ? 'on' : 'down',
  }
}

/** Les lampes du pont qui sont dans l'espace de vie, à leur place dans la scène (celles qui n'y ont ni place ni luminaire nommé n'y sont pas). */
export const sceneLampsOf = (lamps: PlanLamp[]): SceneLamp[] =>
  lamps.flatMap((lamp) => {
    // Une lampe dont le luminaire est nommé dans la scène y est toujours, même sans place sur le plan (sa place est celle du luminaire).
    const place = (lamp.waiting ? null : lampPlace(lamp.x, lamp.y)) ?? (LAMP_FIXTURES.includes(lamp.name.trim().toLowerCase()) ? { x: 0, z: 0 } : null)
    return place ? [{ id: lamp.id, name: lamp.name, ...place, on: lamp.on, reachable: lamp.reachable, brightness: lamp.brightness ?? null, color: lamp.color ?? null }] : []
  })

/** Le volet roulant d'une fenêtre de la scène : celui dont le nom contient la clé de la fenêtre. */
export const shutterOf = (shutters: ShutterInfo[] | undefined, key: string): ShutterInfo | undefined => shutters?.find((candidate) => candidate.name.toLowerCase().includes(key))

/** La part fermée de chaque volet de la scène (de 0 à 1), d'après le dernier ordre donné à son vrai volet. */
export const closedStatesOf = (shutters: ShutterInfo[] | undefined): Record<string, number> =>
  Object.fromEntries(SHUTTER_KEYS.map((key) => [key, closedOf(shutterOf(shutters, key)?.lastCommand ?? null)]))

