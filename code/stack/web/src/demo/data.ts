import type { AcUnit, CameraPower, CameraRow, EventRow, HueAutomation, HueLight, Orientation, PlugState, ShutterInfo } from '@/types'
import type { DemoRoom, DemoState } from './types'

/** Les services de House API : une requête vers l'un d'eux reçoit une réponse de la démo (404 s'il n'est pas simulé), toute autre est refusée sur place. */
export const API_PREFIXES = ['/auth', '/logout', '/direct', '/image', '/events', '/clips', '/snapshots', '/snapshot', '/stream', '/frame', '/audio', '/poe', '/hue', '/welcome', '/fridge', '/desk', '/shutters', '/ac', '/ai', '/plug', '/markers', '/zones', '/box', '/cameras', '/record', '/guest-lan', '/spotlights', '/absence', '/anti-theft', '/intrusion', '/vacation']

/** Les huit caméras de la maison (noms de la scène 3D) : la volière extérieure en portrait, le pommier inversé droit, les autres en paysage. */
const CAMERAS: CameraRow[] = [
  { camera: 'voliere-exterieur', url: '', orientation: 'portrait' },
  { camera: 'voliere-interieur', url: '', orientation: 'landscape' },
  { camera: 'voliere-toit', url: '', orientation: 'landscape' },
  { camera: 'salon-de-jardin', url: '', orientation: 'landscape' },
  { camera: 'pommier', url: '', orientation: 'landscape' },
  { camera: 'pommier-inverse', url: '', orientation: 'upright' },
  { camera: 'portail', url: '', orientation: 'landscape' },
  { camera: 'potager', url: '', orientation: 'landscape' },
]

/** Vrai si la caméra est l'une des huit de la démo : chacune a sa photo fixe dans `public/demo/cameras/`. */
export const isDemoCamera = (camera: string): boolean => CAMERAS.some((row) => row.camera === camera)

/** L'orientation d'une caméra de la démo (paysage pour une caméra inconnue). */
export const orientationOf = (camera: string): Orientation => CAMERAS.find((row) => row.camera === camera)?.orientation ?? 'landscape'

/** Les événements de départ : un mouvement toutes les dix minutes ou presque, sur chaque caméra à tour de rôle ; sans clip (la démo n'a aucune vidéo), la page le dit. */
const LABELS = ['person', 'cat', 'bird']
const eventsFrom = (now: number): EventRow[] =>
  Array.from({ length: 16 }, (_, index) => {
    const camera = CAMERAS[index % CAMERAS.length]
    const started = Math.floor(now) - 420 - index * 610
    return {
      id: `demo-${index}`,
      camera: camera.camera,
      label: LABELS[index % LABELS.length],
      started_at: started,
      ended_at: started + 14,
      clip: null,
      clip_h264: null,
      clip_audio: null,
      clip_shapes: null,
      clip_started_at: null,
      saved: false,
      note: '',
      checked: true,
      orientation: camera.orientation,
    }
  })

/** Les noms fictifs que la démo donne à un clip sauvegardé (le vrai Claude en propose un d'après la vidéo). */
export const CLIP_NAMES = ['chat noir et blanc', 'corneille', 'hérisson', 'personne en rouge', 'renard roux', 'pie']

/** Les pièces de la démo et les identifiants de leurs lampes (ceux des places de la scène : `LAMP_PLACES` de la page Lumière). */
const ROOMS: DemoRoom[] = [
  { id: '1', name: 'Volière', lightIds: ['26'] },
  { id: '2', name: 'Salon', lightIds: ['18', '22', '11', '16'] },
  { id: '3', name: 'Cuisine', lightIds: ['3', '5', '13', '27'] },
  { id: '4', name: 'Entrée', lightIds: ['14'] },
  { id: '5', name: 'Chambre', lightIds: ['2'] },
  { id: '6', name: 'SdB', lightIds: ['9', '10', '19', '28'] },
  { id: '7', name: 'Couloir', lightIds: ['7'] },
]

/** Les lampes : leur nom est celui du luminaire de la scène qu'elles allument (`LAMP_FIXTURES`). `bri` : de 1 à 254. */
const LIGHTS: [id: string, name: string, on: boolean][] = [
  ['2', 'chambre', false],
  ['3', 'cuisine 1', true],
  ['5', 'bar 1', false],
  ['7', 'couloir', false],
  ['9', 'sdb 1', false],
  ['10', 'sdb 4', false],
  ['11', 'ordi 1', true],
  ['13', 'cuisine 2', true],
  ['14', 'bar 2', false],
  ['16', 'ordi 2', false],
  ['18', 'salon', true],
  ['19', 'sdb 3', false],
  ['22', 'salle à manger', true],
  ['26', 'perruche', true],
  ['27', 'entrée', false],
  ['28', 'wc', true],
]

/** Les volets : leur nom contient le mot que la scène cherche (`SHUTTER_KEYS`). */
const SHUTTERS: [id: string, name: string, auto: boolean][] = [
  ['cuisine', 'Volet cuisine', true],
  ['salon', 'Volet salon', true],
  ['pc', 'Volet PC', false],
  ['porte', 'Volet porte', false],
]

/** Les trois clims (identifiants de la vraie maison) et la température de leur pièce. */
const AC_UNITS: [id: string, name: string, power: boolean, roomTemp: number][] = [
  ['salon', 'Salon', true, 21.5],
  ['chambre-invite', 'Chambre invité', false, 19],
  ['chambre-matou', 'Chambre Matou', false, 20],
]

/** Les trois détecteurs de mouvement : la salle de bain (60), la cage à perruches (54 au dedans, 57 au dehors, son nom dit « ext »). */
export const SENSORS = [
  { id: '60', name: 'motion sdb', temperature: 22.4, lux: 120 },
  { id: '54', name: 'motion cage', temperature: 18.2, lux: 800 },
  { id: '57', name: 'motion cage ext', temperature: 9.6, lux: 2400 },
]

/** Les règles fictives des lumières (la forme des règles du pont : un nom, des phrases, activée ou non). */
const AUTOMATIONS: HueAutomation[] = [
  { id: '1', name: 'Lumière du couloir', enabled: true, kind: 'horaire', lines: ['Allume à la tombée de la nuit', 'Éteint à 23 h'] },
  { id: '2', name: 'Lumière de l’entrée', enabled: true, kind: 'capteur', lines: ['Allume quand quelqu’un passe, s’il fait sombre', 'Éteint 5 min après'] },
  { id: '3', name: 'Lampe de la volière', enabled: false, kind: 'horaire', lines: ['Allume à 7 h 30', 'Éteint à la tombée de la nuit'] },
]

const PLUG: PlugState = { alias: 'Chauffage', model: 'HS100', on: false, rssi: -62, onTime: 0, timerSeconds: null, offOnMotion: false }

/** L'état de départ de la démo (neuf à chaque appel : chaque page, chaque test repart de là). */
export const createDemoState = (now = Date.now() / 1000): DemoState => ({
  cameras: CAMERAS.map((camera) => ({ ...camera })),
  power: CAMERAS.map(({ camera }, index): CameraPower => ({ camera, port: index + 1, on: true, powered: true, watts: 4.5, streaming: true })),
  events: eventsFrom(now),
  recordings: {},
  rooms: ROOMS.map((room) => ({ ...room, lightIds: [...room.lightIds] })),
  lights: LIGHTS.map(([id, name, on]): HueLight => ({ id, name, on, bri: on ? 200 : 1, reachable: true, color: null, watts: 6 })),
  fades: {},
  shutters: SHUTTERS.map(([id, name, auto]): ShutterInfo => ({ id, name, lastCommand: 'up', lastAt: null, auto: auto ? { open: true, close: false } : null, closeSeconds: null })),
  acUnits: AC_UNITS.map(
    ([id, name, power, roomTemp]): AcUnit => ({ id, name, reachable: true, power, mode: 'heat', targetTemp: 21, roomTemp, fan: 'auto', vane: 'auto', wideVane: 'center' }),
  ),
  spotlights: [
    { camera: 'pommier', on: false },
    { camera: 'potager', on: false },
  ],
  plug: { ...PLUG },
  plugSince: null,
  plugEnd: null,
  heating: { enabled: true, thresholdC: 8, minutes: 30, cooldownMinutes: 120, motionGuard: false, lastActivationAt: null, nextAllowedAt: null },
  automations: AUTOMATIONS.map((rule) => ({ ...rule, lines: [...rule.lines] })),
  vacation: { enabled: false, since: null },
  antiTheft: { enabled: false },
  motionIntrusion: { enabled: false, siren: true },
  absence: { away: false, since: null },
  carAbsence: { enabled: false, parked: true },
  intrusion: { active: false, since: null },
  fridgeOn: true,
  acSchedule: { enabled: true, units: ['chambre-invite', 'chambre-matou'], on: '08:00', off: '10:00' },
  acOutdoor: { enabled: true, step: 'cold', outsideTemp: 3 },
  claude: { recaps: true, alerts: true, emptyClips: false, scan: true },
  zones: {},
  markers: {},
})
