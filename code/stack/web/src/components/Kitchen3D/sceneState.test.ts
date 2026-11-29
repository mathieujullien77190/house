import type { PlanLamp } from '@house/ui'
import { LAMP_PLACES } from '@/components/Lights/constants'
import type { AcUnit, EventRow, HueSensor, ShutterInfo } from '@/types'
import { lampPlace } from './lighting'
import { acPowersOf, badWeather, closedStatesOf, motionKindsOf, sceneLampsOf, shutterOf, temperaturesOf } from './sceneState'

const unit = (over: Partial<AcUnit>): AcUnit => ({ id: 'salon', name: 'Salon', reachable: true, power: true, mode: 'heat', targetTemp: 21, roomTemp: 22, fan: 'auto', vane: 'auto', wideVane: null, ...over })
const sensor = (over: Partial<HueSensor>): HueSensor => ({ id: '60', name: 'motion sdb', presence: false, presenceSince: null, temperature: 20, lux: 10, dark: false, battery: 90, reachable: true, ...over })
const shutter = (name: string, lastCommand: ShutterInfo['lastCommand']): ShutterInfo => ({ id: name, name, lastCommand, lastAt: null, auto: null })
const lamp = (over: Partial<PlanLamp>): PlanLamp => ({ id: '1', name: 'lampe', x: 0, y: 0, on: true, reachable: true, brightness: null, color: null, ...over }) as PlanLamp

const event = (id: string, camera: string, over: Partial<EventRow> = {}): EventRow => ({
  id,
  camera,
  label: 'motion',
  started_at: 1,
  ended_at: 2,
  clip: `/clips/${id}`,
  clip_h264: null,
  clip_audio: null,
  clip_shapes: null,
  clip_started_at: null,
  saved: false,
  note: '',
  orientation: 'landscape',
  ...over,
})

describe('motionKindsOf', () => {
  it('un warning par caméra : son dernier clip non lu, de la couleur de ce clip', () => {
    expect(
      motionKindsOf([
        event('e5', 'a'),
        event('e4', 'a', { label: 'eyes' }),
        event('e3', 'a', { read: true }),
        event('e2', 'b', { label: 'rain' }),
        event('e1', 'b', { label: 'foliage' }),
        event('d2', 'c', { clip: null }),
        event('d1', 'd', { clip: null, ended_at: null }),
        event('f2', 'e', { label: 'eyes' }),
        event('f1', 'e'),
      ]),
    ).toEqual({
      // Le violet d'un clip plus ancien ne l'emporte pas.
      a: { kind: 'motion', id: 'e5' },
      d: { kind: 'motion', id: 'd1' },
      e: { kind: 'eyes', id: 'f2' },
    })
    expect(motionKindsOf([])).toEqual({})
  })
})

describe('badWeather', () => {
  it('pluie, brouillard ou vent d’au moins 30 km/h ; sans météo, non', () => {
    for (const code of [51, 67, 80, 82, 95, 99, 45, 48]) expect(badWeather({ code, wind: 0 })).toBe(true)
    for (const code of [0, 3, 50, 68, 79, 83, 94, 44, 46, 47, 71]) expect(badWeather({ code, wind: 29.9 })).toBe(false)
    expect(badWeather({ code: 0, wind: 30 })).toBe(true)
    expect(badWeather(null)).toBe(false)
  })
})

describe('acPowersOf', () => {
  it('en marche, à l’arrêt, inconnu si injoignable ; rien tant qu’aucune lecture', () => {
    expect(acPowersOf([unit({}), unit({ id: 'a', power: false }), unit({ id: 'b', reachable: false })])).toEqual({ salon: true, a: false, b: null })
    expect(acPowersOf(null)).toEqual({})
  })
})

describe('temperaturesOf', () => {
  it('les clims, la salle de bain (60) et la cage (54 dedans, 57 dehors d’après le nom)', () => {
    const temps = temperaturesOf(
      [unit({ roomTemp: 21.5 }), unit({ id: 'b', reachable: false })],
      [sensor({ id: '60', temperature: 23 }), sensor({ id: '54', name: 'motion cage', temperature: 18 }), sensor({ id: '57', name: 'motion cage EXT', temperature: 9 })],
    )
    expect(temps).toEqual({ salon: 21.5, b: null, sdb: 23, 'cage-in': 18, 'cage-out': 9 })
  })
  it('un détecteur injoignable ou absent : inconnu ; sans clim lue, que les détecteurs', () => {
    expect(temperaturesOf(null, [sensor({ id: '60', reachable: false })])).toEqual({ sdb: null, 'cage-in': null, 'cage-out': null })
    expect(temperaturesOf(null, [])).toEqual({ sdb: null, 'cage-in': null, 'cage-out': null })
  })
})

describe('sceneLampsOf', () => {
  const inside = Object.values(LAMP_PLACES).find((place) => lampPlace(place.x, place.y) !== null) as { x: number; y: number }
  it('une lampe dans l’espace de vie est placée dans la scène, avec son état', () => {
    const [found] = sceneLampsOf([lamp({ ...inside, brightness: 120, color: '#ff0000', on: false })])
    expect(found).toMatchObject({ id: '1', name: 'lampe', on: false, reachable: true, brightness: 120, color: '#ff0000', ...lampPlace(inside.x, inside.y) })
  })
  it('sans luminosité ni couleur : null', () => {
    const [found] = sceneLampsOf([lamp({ ...inside, brightness: undefined, color: undefined })])
    expect(found).toMatchObject({ brightness: null, color: null })
  })
  it('une lampe hors de l’espace de vie n’y est pas, sauf si son luminaire est nommé (sa place est celle du luminaire)', () => {
    expect(sceneLampsOf([lamp({ x: -9999, y: -9999 })])).toEqual([])
    expect(sceneLampsOf([lamp({ x: -9999, y: -9999, name: '  Couloir ' })])).toMatchObject([{ x: 0, z: 0 }])
  })
  it('une lampe en attente n’a pas encore de place : seul son luminaire nommé la place', () => {
    expect(sceneLampsOf([lamp({ ...inside, waiting: true })])).toEqual([])
    expect(sceneLampsOf([lamp({ ...inside, waiting: true, name: 'perruche' })])).toMatchObject([{ x: 0, z: 0 }])
  })
})

describe('shutterOf, closedStatesOf', () => {
  it('le volet dont le nom contient la clé de la fenêtre', () => {
    const list = [shutter('Volet Cuisine', 'down'), shutter('Volet PC', 'up')]
    expect(shutterOf(list, 'cuisine')?.id).toBe('Volet Cuisine')
    expect(shutterOf(list, 'salon')).toBeUndefined()
    expect(shutterOf(undefined, 'pc')).toBeUndefined()
  })
  it('la part fermée de chaque fenêtre : descendu 1, monté 0, inconnu ou absent 0,5', () => {
    expect(closedStatesOf([shutter('cuisine', 'down'), shutter('salon', 'up'), shutter('pc', null)])).toEqual({ cuisine: 1, salon: 0, pc: 0.5, porte: 0.5 })
    expect(closedStatesOf(undefined)).toEqual({ cuisine: 0.5, salon: 0.5, pc: 0.5, porte: 0.5 })
  })
})
