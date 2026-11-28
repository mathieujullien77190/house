import type { PlanLamp } from '@house/ui'
import type { AcUnit, HueSensor, ShutterInfo } from '@/types'
import { LAMP_FIXTURES } from './constants'
import { lampPlace } from './lighting'
import { closedOf, SHUTTER_KEYS } from './shutters'
import type { SceneLamp } from './types'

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
    'cage-in': from((sensor) => cage(sensor) && !outside(sensor)),
    'cage-out': from((sensor) => cage(sensor) && outside(sensor)),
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
