import type { PlanLamp } from '@house/ui'
import { LAMP_PLACES } from '@/components/Lights/constants'
import type { AcUnit, BoxDevice, BoxState, CameraRow, EventRow, HueSensor, PlugState, ShutterInfo } from '@/types'
import { lampPlace } from './lighting'
import { acPowersOf, closedStatesOf, motionKindsOf, reachOf, sceneLampsOf, shutterOf, signalsOf, temperaturesOf } from './sceneState'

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
        event('d1', 'voliere-interieur', { clip: null, ended_at: null }),
        event('f2', 'e', { label: 'eyes' }),
        event('f1', 'e'),
      ]),
    ).toEqual({
      // Le violet d'un clip plus ancien ne l'emporte pas.
      a: { kind: 'motion', id: 'e5' },
      'voliere-interieur': { kind: 'motion', id: 'd1' },
      e: { kind: 'eyes', id: 'f2' },
    })
    expect(motionKindsOf([])).toEqual({})
  })

  it('seuls les clips montrables comptent : pas un mouvement en cours ni un clip pas encore regardé par Claude', () => {
    expect(
      motionKindsOf(
        [event('g2', 'g', { ended_at: null }), event('g1', 'g', { ended_at: 95 }), event('h2', 'h', { ended_at: 95, checked: true })],
        [],
        100,
      ),
    ).toEqual({ h: { kind: 'motion', id: 'h2' } })
  })

  it('un clip regardé mais effacé, fini il y a peu : pas de warning ; fini depuis longtemps sans clip : caché', () => {
    expect(motionKindsOf([event('i1', 'i', { clip: null, ended_at: 95, checked: true })], [], 100)).toEqual({})
    expect(motionKindsOf([event('j1', 'j', { clip: null, ended_at: 95, checked: true })], [], 100_000)).toEqual({})
  })

  it('un clip repéré par Claude : la couleur de sa catégorie, même de pluie ou de feuillage, gardé ou jeté', () => {
    const seen = { kind: 'animal', note: 'renard', model: 'sonnet', at: 1 } as const
    expect(
      motionKindsOf([
        event('a1', 'a', { label: 'rain', claude: { ...seen, decision: null } }),
        event('b1', 'b', { label: 'eyes', claude: { ...seen, kind: 'cat', decision: 'keep' } }),
        event('c1', 'c', { label: 'foliage', claude: { ...seen, kind: 'bird', decision: 'drop' } }),
        event('d1', 'd', { claude: { ...seen, kind: 'person', decision: 'drop' } }),
        event('e1', 'e', { claude: { ...seen, kind: 'other', decision: null } }),
      ]),
    ).toEqual({ a: { kind: 'animal', id: 'a1' }, b: { kind: 'cat', id: 'b1' }, c: { kind: 'bird', id: 'c1' }, d: { kind: 'person', id: 'd1' }, e: { kind: 'other', id: 'e1' } })
  })

  it('le dernier clip d’une caméra regardé : plus de warning, même si des clips plus anciens restent non lus', () => {
    expect(
      motionKindsOf([
        event('a3', 'a', { read: true }),
        event('a2', 'a', { label: 'eyes' }),
        event('a1', 'a'),
        // Un clip de pluie plus récent ne compte pas : le dernier vrai clip est lu.
        event('b2', 'b', { label: 'rain' }),
        event('b1', 'b', { read: true }),
        event('b0', 'b'),
        event('c1', 'c'),
      ]),
    ).toEqual({ c: { kind: 'motion', id: 'c1' } })
  })

  it('pas de warning pour une caméra dont le mode pluie ou vent s’applique en ce moment ; à `off` ou sans mode, ses warnings restent', () => {
    const camera = (name: string, rain?: CameraRow['rain']): CameraRow => ({ camera: name, url: `/stream/${name}`, orientation: 'landscape', ...(rain === undefined ? {} : { rain }) })
    const events = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((name, index) => event(`e${index}`, name))
    const kinds = motionKindsOf(events, [camera('a', 'rain'), camera('b', 'heavy'), camera('c', 'fog'), camera('d', 'wind'), camera('e', 'off'), camera('f')])
    expect(Object.keys(kinds)).toEqual(['e', 'f', 'g'])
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
    expect(temps).toEqual({ salon: 21.5, b: null, sdb: 23, outside: null, 'cage-in': 18, 'cage-out': 9 })
  })
  it('un détecteur injoignable ou absent : inconnu ; sans clim lue, que les détecteurs', () => {
    expect(temperaturesOf(null, [sensor({ id: '60', reachable: false })])).toEqual({ sdb: null, outside: null, 'cage-in': null, 'cage-out': null })
    expect(temperaturesOf(null, [])).toEqual({ sdb: null, outside: null, 'cage-in': null, 'cage-out': null })
  })
  it('le dehors : la première clim qui répond et le donne (le groupe extérieur de la pompe à chaleur) ; aucune : inconnu', () => {
    const units = [unit({ id: 'a', reachable: false, outsideTemp: 9 }), unit({ id: 'b', outsideTemp: null }), unit({ id: 'c' }), unit({ id: 'd', outsideTemp: -0.5 }), unit({ id: 'e', outsideTemp: 4 })]
    expect(temperaturesOf(units, []).outside).toBe(-0.5)
    expect(temperaturesOf(units.slice(0, 3), []).outside).toBeNull()
  })
})

describe('signalsOf', () => {
  const plug = (rssi: number): PlugState => ({ alias: 'chauffage', model: 'HS100', on: true, rssi, onTime: 0, timerSeconds: null, offOnMotion: false })
  const box = (devices: Partial<BoxDevice>[]): BoxState => ({ devices }) as unknown as BoxState
  it('chaque clim (null injoignable ou sans mesure), la prise, le Player quand la box le voit sur son WiFi', () => {
    expect(
      signalsOf([unit({ rssi: -48 }), unit({ id: 'a', rssi: -50, reachable: false }), unit({ id: 'b' })], plug(-66), box([{ name: 'PC', signal: -40 }, { name: 'Freebox Player', signal: -57 }])),
    ).toEqual({ salon: -48, a: null, b: null, plug: -66, player: -57 })
  })
  it('les deux cartes ESP32 : celle des volets (nom avec « volet ») et l’autre (servos), leur signal ou null si la box les connaît sans signal ; absentes : pas de barres', () => {
    expect(signalsOf([], null, box([{ name: 'esp32-volet', signal: -61 }, { name: 'esp32-57C22C', signal: -75 }, { name: 'volet-clim', signal: -50 }]))).toEqual({ plug: null, 'esp-shutters': -61, 'esp-servos': -75 })
    expect(signalsOf([], null, box([{ name: 'esp32-57C22C' }, { name: 'esp32-volet', signal: null }]))).toEqual({ plug: null, 'esp-shutters': null, 'esp-servos': null })
    expect(signalsOf([], null, box([{ name: 'esp32-volet', signal: -61 }]))).toEqual({ plug: null, 'esp-shutters': -61 })
  })
  it('sans clim lue ni prise : la prise inconnue ; un Player câblé ou sans box : pas de barres', () => {
    expect(signalsOf(null, null, undefined)).toEqual({ plug: null })
    // La prise Kasa rend 0 sans mesure : inconnue.
    expect(signalsOf([], plug(0), box([{ name: 'Freebox Player', signal: null }]))).toEqual({ plug: null })
  })
})

describe('signalsOf et reachOf : le répéteur WiFi', () => {
  const box = (devices: Partial<BoxDevice>[]): BoxState => ({ devices }) as unknown as BoxState
  it('l’appareil de la box nommé `repeteur-relais-chauffage` : son signal (null sans mesure) et joignable quand il est actif', () => {
    const seen = box([{ name: 'Repeteur-Relais-Chauffage', signal: -52, active: true }])
    expect(signalsOf([], null, seen)).toEqual({ plug: null, extender: -52 })
    expect(reachOf(null, null, seen).extender).toBe('on')
    const idle = box([{ name: 'repeteur-relais-chauffage', active: false }])
    expect(signalsOf([], null, idle)).toEqual({ plug: null, extender: null })
    expect(reachOf(null, null, idle).extender).toBe('down')
  })
})

describe('reachOf', () => {
  const plug: PlugState = { alias: 'chauffage', model: 'HS100', on: true, rssi: -60, onTime: 0, timerSeconds: null, offOnMotion: false }
  const box = (devices: Partial<BoxDevice>[]): BoxState => ({ devices }) as unknown as BoxState
  it('une clim répond en marche (on), à l’arrêt (off) ou pas du tout (down) ; la prise : répond ou non', () => {
    const reach = reachOf([unit({}), unit({ id: 'a', power: false }), unit({ id: 'b', reachable: false })], plug, undefined)
    expect(reach).toMatchObject({ 'ac:salon': 'on', 'ac:a': 'off', 'ac:b': 'down', plug: 'on' })
    expect(reachOf(null, null, undefined)).toEqual({ plug: 'down', fridge: 'down', desk: 'down', laptop: 'down', phone: 'down', 'google-home': 'down', extender: 'down', 'esp-shutters': 'down', 'esp-servos': 'down' })
  })
  it('le bureau : joignable quand sa prise a répondu', () => {
    expect(reachOf(null, null, undefined, null, { watts: 80, on: true, rssi: -50 }).desk).toBe('on')
    expect(reachOf(null, null, undefined, null, null).desk).toBe('down')
  })
  it('le frigo : joignable quand sa prise a répondu', () => {
    expect(reachOf(null, null, undefined, { watts: 62, on: true, rssi: -55 }).fridge).toBe('on')
    expect(reachOf(null, null, undefined, null).fridge).toBe('down')
  })
  it('le portable, le téléphone, la Google Home et les deux cartes ESP32 : joignables quand la box les voit actifs', () => {
    const reach = reachOf(null, null, box([{ name: 'PC-Portable', active: true }, { name: 'Core-M6', active: true }, { name: 'Google-Home-Mini', active: true }, { name: 'esp32-volet', active: true }, { name: 'esp32-57C22C', active: true }]))
    expect(reach).toMatchObject({ laptop: 'on', phone: 'on', 'google-home': 'on', 'esp-shutters': 'on', 'esp-servos': 'on' })
    // Connus mais inactifs : injoignables.
    expect(reachOf(null, null, box([{ name: 'esp32-volet', active: true }, { name: 'esp32-57C22C', active: false }]))).toMatchObject({ 'esp-shutters': 'on', 'esp-servos': 'down' })
    expect(reachOf(null, null, box([{ name: 'pc-portable', active: false }, { name: 'Core-M6', active: false }, { name: 'google-home', active: false }])).laptop).toBe('down')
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
