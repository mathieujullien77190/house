import type { Positions } from './types'

export const POLL_MS = 5000
/** « Calme depuis 02/11 15:44 » : le début, puis la date écrite à la française. */
export const CALM_TEXT = 'Calme depuis'
export const MOTION_TEXT = 'Mouvement'
export const UNKNOWN_MOTION_TEXT = 'Mouvement inconnu'
export const DARK_TEXT = 'sombre'
/** La clé de « busy » pendant « Tout allumer » ou « Tout éteindre » (la même que celle de @house/ui). */
export const ALL_KEY = 'all'
export const ERROR_TEXT = 'Le pont Hue n’a pas répondu.'
export const NOT_CONFIGURED_TEXT = 'Le pont Hue n’est pas configuré (HUE_APP_KEY).'
export const EMPTY_TEXT = 'Aucune lampe trouvée.'
/** La puissance max du pont : allumer une lampe envoie toujours cette luminosité. */
export const MAX_BRI = 254
export const LOADING_TEXT = 'Chargement des lumières…'
/**
 * Les zones de la maison et leurs lampes, par identifiant de lampe du pont (leurs noms peuvent changer, pas leur identifiant) :
 * une zone se commande d'un coup (allumer, éteindre, luminosité), à la place des pièces du pont, qui ne suivent pas la maison.
 */
export const ZONES: { id: string; name: string; lights: string[]; sensors?: string[] }[] = [
  // L'ordre de la liste : la volière (la lampe des perruches et les détecteurs de la cage), le salon, la cuisine, l'entrée, puis le reste. Les zones allumées ne remontent plus.
  // Le détecteur de mouvement de la cage à perruches (identifiant du pont) : mouvement, température et luminosité.
  { id: 'voliere', name: 'Volière', lights: ['26'], sensors: ['54'] },
  { id: 'salon', name: 'Salon', lights: ['11', '16', '18', '22'] },
  { id: 'cuisine', name: 'Cuisine', lights: ['13', '27', '3', '5'] },
  { id: 'entree', name: 'Entrée', lights: ['14'] },
  { id: 'sas', name: 'Sas', lights: ['2'] },
  // La lampe de dehors et le détecteur sous la fenêtre du PC (« motion exterieur », 57).
  { id: 'dehors', name: 'Dehors', lights: ['15'], sensors: ['57'] },
  // Les lampes du pont qui ne sont dans aucune zone (« SdB 2 », la lampe 1, par exemple) ne sont pas dans l'application.
  // La salle de bain et le WC ne font qu'une zone (la lampe 28 est celle du WC) ; son détecteur de mouvement (« motion sdb », identifiant 60 du pont) allume toutes ses lampes.
  { id: 'sdb', name: 'SdB', lights: ['9', '10', '19', '8', '6', '4', '28'], sensors: ['60'] },
  { id: 'couloir', name: 'Couloir', lights: ['7'] },
]
/** Les zones que « Tout allumer » et « Tout éteindre » ne touchent pas : la volière (la lampe des perruches) reste à part. */
export const EXCLUDED_FROM_ALL = ['voliere']

/**
 * Les positions que le navigateur gardait avant que l'API ne les garde : lues comme les plus anciennes, jamais effacées ni réécrites.
 */
export const LEGACY_STORAGE_KEY = 'house-lights-positions-v1'

/**
 * Où sont posées les ampoules, par identifiant de lampe du pont : celles que tu as placées sur le plan (540 × 300, origine en haut
 * à gauche de la maison). Une lampe qui n'est pas ici attend dans la zone « À placer », à droite de la maison.
 */
export const LAMP_POSITIONS: Positions = {
  '2': { x: 300, y: 380 },
  '3': { x: 331, y: 140 },
  '4': { x: 205, y: 14 },
  '6': { x: 207, y: 40 },
  '7': { x: 171, y: 166 },
  '8': { x: 194, y: 66 },
  '9': { x: 162, y: 24 },
  '10': { x: 163, y: 117 },
  '11': { x: 263, y: 237 },
  '13': { x: 263, y: 68 },
  '14': { x: 404, y: 162 },
  '15': { x: 65, y: 75 },
  '16': { x: 455, y: 236 },
  '18': { x: 527, y: 263 },
  '19': { x: 162, y: 64 },
  '22': { x: 526, y: 211 },
  '26': { x: 559, y: -22 },
  '27': { x: 289, y: 140 },
  '28': { x: 204, y: 115 },
}

/** La zone « À placer » de l ancien plan : une position gardée à droite de cette abscisse veut dire « pas encore placée ». */
export const SIDE_ZONE = { x: 590, w: 98 }
/** La cage à perruches : 5 m sur 3 m (tournée d'un quart de tour : 117 × 195 unités), dans l'angle nord-est du jardin, à droite de la maison. */
// La cage fait exactement 6 × 85 cm sur 4 × 85 cm (5,1 m sur 3,4 m, le grand côté vertical), à l'échelle réelle de la carte (la maison de 12,4 m fait 540 unités) ; elle est
// décalée de 50 cm vers le bas par rapport au dessin d'origine (y = -262).
const CAGE_UNITS_PER_METER = 540 / 12.4
export const PLAN_CAGE = {
  x: 583,
  y: Math.round(-262 + 0.5 * CAGE_UNITS_PER_METER),
  w: Math.round(4 * 0.85 * CAGE_UNITS_PER_METER),
  h: Math.round(6 * 0.85 * CAGE_UNITS_PER_METER),
}
/** L'échelle du plan de la mosaïque : la maison fait 14 m (les 540 unités) sur 7,5 m (les 300), soit environ 39 unités le mètre. */
export const UNITS_PER_METER = 39
/** Le portail (à gauche, en haut mais pas tout en haut) et le portillon (en bas à droite, mais pas tout à droite), sur l'arc du terrain. */
export const PLAN_GATES = [
  { id: 'portail', name: 'Portail', x1: -258, y1: 96, x2: -205, y2: 237 },
  { id: 'portillon', name: 'Portillon', x1: 552, y1: 799, x2: 501, y2: 790 },
]
/** La maison est poussée de 1 m vers la droite (vers l'est). */
export const HOUSE_SHIFT = UNITS_PER_METER
/** Les unités du repère des lampes par mètre : la maison y fait 540 unités de large pour 12,4 m. */
export const LAMP_UNITS_PER_METER = 540 / 12.4
/** La hauteur de la maison dans ce repère : 7,65 m (l'ancien dessin des lumières la faisait de 300 unités, `fromHousePlan` l'allonge). */
export const LAMP_HOUSE_HEIGHT = Math.round(7.65 * LAMP_UNITS_PER_METER)
/**
 * La place des lampes du pont dans ce repère (celles qu'on avait posées sur l'ancienne carte, reprises une fois en dur) ; une lampe qui n'y est pas prend sa place dans
 * l'ancien plan des lumières (`LAMP_POSITIONS`, `/hue/positions`).
 */
export const LAMP_PLACES: Record<string, { x: number; y: number }> = {
  '2': { x: 146.08, y: 260.87 },
  '3': { x: 300.03, y: 138.2 },
  '5': { x: 406.86, y: 64.82 },
  '7': { x: 207.93, y: 167.11 },
  '9': { x: 192.89, y: 20.05 },
  '10': { x: 192.94, y: 119.88 },
  '13': { x: 305.02, y: 63.27 },
  '14': { x: 479.88, y: 164.02 },
  '18': { x: 568.94, y: 291.86 },
  '19': { x: 191.96, y: 69.78 },
  '22': { x: 570.92, y: 219.86 },
  '26': { x: 728.03, y: -160.73 },
  '27': { x: 354.95, y: 136.8 },
  '28': { x: 236.17, y: 120.16 },
}
/**
 * Deux caméras sur la cage à perruches : une en bas à droite qui regarde tout droit en haut, une en haut à gauche qui regarde tout droit
 * en bas ; leur champ de vision est un croissant (40 à 50°, de 24 unités (0,6 m) jusqu à 190 ou 260 : il part tout près de la caméra).
 */
export const PLAN_CAMERAS = [
  {
    id: 'cage-bas-droite',
    name: 'Caméra voliere-interieur (bas à droite de la cage, regarde vers le haut)',
    x: 655,
    y: -73,
    angle: 0,
    fov: 50,
    near: 18,
    far: 190,
  },
  {
    id: 'cage-haut-gauche',
    name: 'Caméra voliere-exterieur (haut à gauche de la cage, regarde vers le bas)',
    x: 628,
    y: -256,
    angle: 180,
    fov: 50,
    near: 18,
    far: 190,
  },
  // Sur l'avancée de l'entrée (x 579 à 638, y 72 à 150 après le décalage de la maison), regarde vers la cage : presque tout droit en haut (5° vers la droite).
  {
    id: 'entree',
    name: 'Caméra voliere-toit (sur la maison, regarde vers la cage)',
    x: 608,
    y: 90,
    angle: 5,
    fov: 40,
    near: 18,
    far: 260,
  },
  // À côté de la cage, sur son flanc gauche, regarde le jardin à gauche (270° : tout droit vers la gauche).
  {
    id: 'cage-jardin',
    name: 'Caméra à côté de la cage (regarde le jardin à gauche)',
    x: 566,
    y: -165,
    angle: 270,
    fov: 60,
    near: 18,
    far: 330,
  },
  // Six caméras de plus (5 à 10), posées au nord de la maison en attendant d'être placées à la main (mode « Modifier » de la carte) ; liées à aucune vraie caméra au départ.
  { id: 'camera-5', name: 'Caméra 5 (à placer)', x: 170, y: -100, angle: 0, fov: 60, near: 18, far: 200 },
  { id: 'camera-7', name: 'Caméra 7 (à placer)', x: 170, y: -170, angle: 0, fov: 60, near: 18, far: 200 },
  { id: 'camera-8', name: 'Caméra 8 (à placer)', x: 330, y: -170, angle: 0, fov: 60, near: 18, far: 200 },
  { id: 'camera-9', name: 'Caméra 9 (à placer)', x: 170, y: -240, angle: 0, fov: 60, near: 18, far: 200 },
]
/**
 * Les quatre coins de l'allée du garage, du portail jusque sous la terrasse de la maison (x = 10 : le portail en bois du garage, dans la vue 3D) : un peu plus large que le portail (3 unités de chaque côté, dans le prolongement
 * du portail) pour qu'il arrive pile à lui et pile aux carreaux ; il passe sous le pavage. Dans l'ordre : haut gauche, bas gauche (côté portail), bas droite, haut droite.
 * En modification, on déplace chaque coin à la main (`garage-corner-<n>` dans les éléments du plan gardé par l'API).
 */
export const PLAN_GARAGE_CORNERS: [number, number][] = [
  [-259, 93],
  [-204, 252],
  [10, 252],
  [10, 93],
]
/**
 * Les caméras de la maison qui sont sur le plan : le nom de la caméra (celui de l'API, le titre de sa vignette) et l'identifiant de son icône.
 * Passer la souris sur la vignette sélectionne l'icône ; sélectionner l'icône met la vignette en surbrillance.
 */
export const PLAN_CAMERA_LINKS: Record<string, string> = { 'voliere-interieur': 'cage-bas-droite', 'voliere-exterieur': 'cage-haut-gauche', 'salon-de-jardin': 'cage-jardin', 'voliere-toit': 'entree' }
/** La lampe « Perruche » (identifiant 26 du pont) dans la cage : au milieu (la cage va de 583 à 700 sur x, de -262 à -67 sur y). Son état est celui du pont. */
export const PLAN_LAMP_POSITION = { x: 657, y: -143 }
