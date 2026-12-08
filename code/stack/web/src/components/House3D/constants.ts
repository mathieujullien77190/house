import type { LightMode, RunSpec, Vec3 } from './types'

// Dimensions en mètres (1 unité three.js = 1 m), d'après les photos : la cuisine est un U de 2,8 m de large, son fond (la hotte) à z = -1.2,
// le mur des fenêtres à x = 1.4 et, de l'autre côté, la cloison de bar. Le U est ouvert vers +z (l'est). Voir `ROOM` pour les axes.
// Les largeurs de caissons sont estimées sur les photos (plus ou moins 5 cm).
export const VIEW_HEIGHT = 520

export const TITLE = 'La maison en 3D'
export const HINT = 'Glisse (clic gauche ou clic molette) pour tourner, clic droit pour déplacer, molette (ou pincement) pour zoomer. Clique une ampoule ou la clim pour l’allumer ou l’éteindre, une caméra pour l’ouvrir, une fenêtre pour monter ou descendre son volet.'
export const ARIA_LABEL =
  'Cuisine en U en 3D : caissons bas bleu nuit, plan de travail en bois, plaque à induction sous une hotte en inox, évier de ferme blanc, lave-vaisselle et parquet : glisser pour tourner, molette pour zoomer'
/** Les lampes Hue dont le luminaire est dessiné et nommé dans la scène (noms du pont, en minuscules) : elles s'y allument même sans place sur le plan. */
export const LAMP_FIXTURES = ['salon', 'salle à manger', 'ordi 1', 'ordi 2', 'cuisine 1', 'cuisine 2', 'bar 1', 'bar 2', 'entrée', 'couloir', 'chambre', 'sdb 1', 'wc', 'sdb 3', 'sdb 4', 'sdb 5', 'sdb 6', 'sdb 7', 'hue ambiance lamp 1', 'perruche']
/**
 * La lumière du jour, mise d'une manière générale (pas de rayon par fenêtre) : l'ambiance de nuit (`night`), ce que le plein jour y ajoute
 * tous volets ouverts (`day`), et la force du soleil qui porte les ombres (`sun`). Entre les deux, elle suit la part de vitre découverte et le ciel (choix « Heure actuelle » : `LIGHT_OPTIONS`).
 */
export const DAYLIGHT = { night: 0.2, day: 1.9, sun: 1.5 }
/** Les vraies caméras des deux modèles de la scène : celle du mât de l'entrée et celle du coin de la cage (les mêmes liens que `PLAN_CAMERA_LINKS` de `Lights/constants.ts`). */
export const MAST_CAMERA = 'voliere-toit'
export const GARDEN_CAMERA = 'salon-de-jardin'
/** La caméra du potager : en haut du coin du claustra des cuves, elle regarde les bacs. */
export const POTAGER_CAMERA = 'potager'
/** La caméra posée dans la cage, juste derrière celle du jardin : elle regarde vers les poubelles, à travers la cage. */
export const CAGE_CAMERA = 'voliere-exterieur'
/** La caméra de l'intérieur de la cage, à côté de sa porte intérieure : son nom dans la maison. */
export const INNER_CAGE_CAMERA = 'voliere-interieur'
/** La caméra accrochée au pommier : elle regarde vers le prunus, un peu à sa droite. */
export const APPLE_CAMERA = 'pommier'
/** La caméra accrochée de l'autre côté du même tronc : elle regarde à l'opposé. */
export const APPLE_BACK_CAMERA = 'pommier-inverse'
/** La caméra du portail : sur la barrière de l'allée du garage, elle regarde le portail et la voiture en contrebas. */
export const GATE_CAMERA = 'portail'
export const RESET_LABEL = 'Réinitialiser la vue'
export const TOP_LABEL = 'Vue du dessus'
/** Le bouton de la vue « Matrix » (arêtes vertes sur fond noir, caméras telles quelles) : activer, puis revenir à la vue normale. */
export const MATRIX_LABEL = { on: 'Vue Matrix', off: 'Vue normale' }
export const NO_WEBGL_TEXT = 'La vue 3D demande WebGL, que ce navigateur ne propose pas.'
/**
 * Le choix de la lumière, au-dessus de la vue : « Jour » (plein jour forcé, quels que soient l'heure, la météo et les volets) ou
 * « Heure actuelle » (le jour qui entre vraiment : la nuit, seules les lampes allumées éclairent).
 */
export const LIGHT_LABEL = 'Lumière'
export const LIGHT_OPTIONS: { id: LightMode; label: string }[] = [
  { id: 'day', label: 'Jour' },
  { id: 'now', label: 'Heure actuelle' },
]

/**
 * La qualité du rendu, selon l'appareil (téléphone : moins de 1024 px de large, `useMobile`), choisie une fois à l'ouverture de la vue :
 * le plus de pixels dessinés par pixel d'écran, le lissage des bords (MSAA), le côté de la carte d'ombre du soleil (px), et la part des
 * bouquets d'herbe semés, et si les haies de spirées gardent leurs feuilles et leurs fleurs (sur téléphone : le bloc vert seul).
 */
export const QUALITY = {
  desktop: { pixelRatio: 2, antialias: true, shadowMap: 4096, grass: 1, leafyHedges: true, matrixStart: false },
  // Le téléphone : la vue Matrix à l'ouverture (des traits, bien moins lourds que la scène pleine ; le bouton ramène la vue normale, allégée : ombre, herbe et haies), à la définition normale de l'écran, avec l'anticrénelage.
  phone: { pixelRatio: 2, antialias: true, shadowMap: 2048, grass: 0.5, leafyHedges: false, matrixStart: true },
}
export type Quality = (typeof QUALITY)['desktop']

/**
 * Tout l'espace de vie, d'après le plan de la maison de la WebApp (`PLAN_ROOMS` de `web/src/components/Lights/constants.ts`, 43,5 unités par mètre d'ouest en est).
 * Les axes de la scène ne sont pas ceux du plan : **x croît vers le nord** (x max : le mur des fenêtres de la cuisine, x min : la façade sud aux baies vitrées)
 * et **z croît vers l'est** (z min : le mur ouest de la télé et de la hotte, z max : le mur est du bureau et de la porte d'entrée).
 * La largeur nord-sud de la cuisine (2,8 m) vient des photos (le plan la donne plus large) ; la longueur ouest-est (7,4 m) vient du plan.
 */
export const ROOM = { xMin: -5.48, xMax: 1.4, zMin: -1.5, zMax: 5.95, height: 2.36 }
/** La cuisine : du mur ouest au mur de l'escalier (4,8 m), entre le mur des fenêtres et la cloison de bar. Son plafond est en plaque de plâtre, le reste de la pièce a un lambris blanc. */
export const KITCHEN = { xMin: -1.4, xMax: 1.4, zMin: -1.2, zMax: 3.39 }
/** L'entrée : un couloir sous l'escalier, entre la cuisine et la porte du mur est ; le claustra (x) le sépare du salon à partir du poteau (z). Mesuré face à la porte : 19 cm de mur à droite (côté claustra), 3 cm à gauche, puis le mur nord revient de 1,43 m (`depth`) avant de rejoindre, 23,5 cm plus au sud, le retour de mur du frigo. */
export const ENTRY = { x: -2.59, postZ: 2.74, claustraZ: 3.85, wallZ: 4.71, doorZ: 4.94, doorX: -1.88, doorWidth: 0.88, doorHeight: 2.11, northX: -1.36, depth: 1.43, muret: 0.86 }
/** Le retour de mur à droite du frigo : un bout de mur qui part du mur de l'escalier et revient vers le bar (61 cm côté entrée, 49 cm côté cuisine), à la limite de la cuisine et du salon. */
const FRIDGE_WALL = { length: 0.49 }
/** Où se trouvent les meubles (centres, en mètres), d'après les photos : à corriger avec les vraies cotes. */
export const LAYOUT = {
  tv: { x: -3.95, width: 1.25 },
  door: { x: -2.05, width: 0.73 },
  pouf: { x: -2.72, z: -1.15 },
  sofa: { x: -4.35, z: 1.5 },
  coffee: { x: -3.75, z: 0.45 },
  armchair: { x: -2.84, z: 1.45 },
  dining: { x: -4, z: 3.15 },
  desk: { x: -3.72, z: 5.56 },
  libraryWindow: { z: 4.63 },
  bays: { door: { z: -0.55, width: 1.2 }, window: { z: 1.55, width: 2.2, height: 1.25, bottom: 0.95 }, curtains: [-1.32, 0.25, 2.46] },
  // Le buffet va du dernier rideau (son bord est à 2,61) jusqu'à 10 cm de la fenêtre du bureau.
  sideboard: { z: 3.33, width: 1.4, depth: 0.4, height: 0.9 },
  bistro: { x: 0.13, z: 2.53 },
  nookLamp: { x: 0.3, z: 2.35 },
  puzzle: { x: KITCHEN.xMin, y: 1.72, z: -0.5, width: 0.8, height: 0.58 },
  cellar: { x: 0.13 },
  fridge: { x: -0.925 },
}

/** Un caisson bas : un socle en retrait, le corps, puis le plan de travail de 4 cm (85 cm au total). Les façades ont un cadre de 5,5 cm qui dépasse de 6 mm du panneau. */
export const CABINET = { depth: 0.6, plinth: 0.1, plinthSetback: 0.05, body: 0.78, front: 0.02, gap: 0.004, frame: 0.055, relief: 0.006 }
export const WORKTOP = { thickness: 0.04, overhang: 0.02 }
/** Le haut du plan de travail. */
export const COUNTER_TOP = CABINET.plinth + CABINET.body + WORKTOP.thickness

/** Les trois files du U. Le fond va de gauche à droite ; le côté droit (fenêtres) du fond vers l'avant ; le côté gauche (cloison) de l'avant vers le fond. */
export const RUNS: RunSpec[] = [
  {
    id: 'back',
    x: -0.8,
    z: -0.6,
    angle: 0,
    modules: [
      { kind: 'door', width: 0.4 },
      { kind: 'oven', width: 0.6 },
      { kind: 'door', width: 0.2 },
      { kind: 'door', width: 0.4 },
    ],
  },
  {
    id: 'right',
    x: 0.8,
    z: -1.2,
    angle: -Math.PI / 2,
    endPanel: true,
    modules: [
      { kind: 'door', width: 0.6 },
      { kind: 'sink', width: 0.6 },
      { kind: 'dishwasher', width: 0.6 },
      { kind: 'door', width: 0.7 },
    ],
  },
  {
    id: 'left',
    x: -0.75,
    z: 1.33,
    angle: Math.PI / 2,
    modules: [
      { kind: 'wine', width: 0.2 },
      { kind: 'drawers', width: 0.9 },
      { kind: 'door', width: 0.4 },
      { kind: 'door', width: 0.4 },
      { kind: 'door', width: 0.63 },
    ],
  },
]

/** La plaque : sur le four, au milieu du fond. */
export const HOB = { run: 'back', module: 1, width: 0.58, depth: 0.51, thickness: 0.006 }
/** La hotte inox au-dessus de la plaque : le bas du caisson, sa hauteur, sa largeur et sa profondeur en bas, la largeur du conduit jusqu'au plafond. */
export const HOOD = { bottom: 1.57, height: 0.32, widthBottom: 0.6, depthBottom: 0.5, widthTop: 0.2 }
/** La crédence en inox derrière la plaque. */
export const SPLASH = { width: 0.6, height: 0.7 }
/** L'évier de ferme : un bloc blanc de 60 cm dont la façade dépasse de 3 cm devant les portes et dont le bord monte de 10 cm au-dessus du plan. */
export const SINK = { width: 0.6, depth: 0.52, height: 0.22, wall: 0.04, above: 0.1, protrusion: 0.03 }
/** Le carrelage beige (métro) entre le plan de travail et les étagères. */
export const TILES = { height: 0.3 }
/** Entre la cuisine et le salon, depuis le mur ouest : un mur plein de 1,60 m (jusqu'à la porte du couloir, dans l'angle), puis le bar de 1,20 m (un muret coiffé d'une tablette en bois, lambris bleu côté salon), puis l'ouverture. */
export const PARTITION = { wall: 1.59, bar: 1.24, height: 1.09, thickness: 0.22, ledge: 0.05 }
export const WINDOWS = { z: [-0.6, 0.45], width: 0.6, height: 2.27 - (COUNTER_TOP + TILES.height + 0.04), bottom: COUNTER_TOP + TILES.height + 0.04 }
/** La fenêtre du coin repas, à côté de la petite table. */
export const NOOK_WINDOW = { z: 1.95, width: 1.2, height: 1.15, bottom: 1.12 }

export const COLORS = {
  cabinet: 0x1c3250,
  carcass: 0x142438,
  plinth: 0x14181d,
  wall: 0xf2efe9,
  tile: '#d9cfbb',
  tileGrout: '#b9ae9a',
  sink: 0xf8f8f5,
  brass: 0xb8923c,
  hob: 0x14171a,
  hobRing: 0x8a9096,
  steel: 0xc3c7cc,
  nickel: 0xb4b7ba,
  ovenGlass: 0x0e1012,
  // Le ton moyen des lames du plan de travail (`butcherTexture` : teinte 32 à 38°, saturation 46 à 56 %, clarté 46,5 à 57,5 %, soit 0xc49047 à l'écran, le ton qu'avait l'étagère de la salle de bain) : les étagères,
  // les poutres, la tablette du bar, le claustra et son poteau le prennent, chacun avec son propre veinage. `woodTexture` peint les composantes linéaires
  // de three.js (pas le sRGB) : pour qu'il rende 0xc49047, on lui donne 0xe3c690 (la couleur dont les composantes linéaires valent ce ton).
  worktop: 0xe3c690,
  shelf: 0xe3c690,
  beam: 0xe3c690,
  // Le chêne des plinthes (l'ancien ton des poutres).
  skirting: 0xc08a4a,
  bracket: 0x15171a,
  window: 0xffffff,
  blind: 0xf1ead8,
  glass: 0xb8cfe4,
  lamp: 0x16181b,
  bottle: 0x2b5a3a,
}

/** La vue d'arrivée (et de « Réinitialiser la vue ») : sa position et le point qu'elle regarde (champ de 35°). */
export const START: Vec3 = { x: -18.4, y: 14.34, z: -13.61 }
export const START_TARGET: Vec3 = { x: -7.21, y: 4.29, z: -5.3 }
/** La vue du dessus : sa position et le point qu'elle regarde. */
export const TOP: Vec3 = { x: -2.2, y: 13, z: 2.9 }
export const TARGET: Vec3 = { x: -2.2, y: 0.6, z: 2.5 }

/** Le plan de la maison, en unités du plan (540 × 300) : le mur ouest de la cuisine et du salon, le mur est, le mur entre la cuisine et le salon, et le mur ouest de l'escalier. */
export const PLAN_HOUSE = { livingWest: 210, east: 540, kitchenSouth: 140, height: 300, stairsWest: 420 }
/**
 * La lumière d'une lampe Hue dans la scène : sa teinte sans couleur donnée (blanc chaud), son intensité à pleine puissance, le plancher
 * d'une lampe allumée au minimum, la hauteur d'une ampoule sans luminaire, et la distance sous laquelle une lampe prend un luminaire dessiné.
 */
export const LAMP_LIGHT = { color: '#ffd9a0', intensity: 5, floor: 0.12, height: 2.1, pickRadius: 0.2, hitRadius: 0.07, matchDistance: 2 }
export const LAMPS_ON_TEXT = (on: number, total: number): string => `${on} lampe${on > 1 ? 's' : ''} allumée${on > 1 ? 's' : ''} sur ${total} dans la pièce`

export const TITLE_CLASS = 'm-0 text-[1.15rem] font-semibold text-fg'
export const INTRO_CLASS = 'mb-3 mt-0.5 text-[0.9rem] text-muted'
export const BUTTONS_CLASS = 'mb-2 flex flex-wrap items-center gap-2'
export const HOST_CLASS = 'relative w-full overflow-hidden rounded-lg border border-line'
export const HINT_CLASS = 'mb-0 mt-2 text-xs text-muted'

/** La bibliothèque (caisses et livres du projet « order ») : l'écart avec le mur est, l'épaisseur d'un panneau, le bois des caisses et le noir du meuble vitré. */
/** La bibliothèque : écart et épaisseur des planches, bois des caisses (un marron tirant sur le gris, d'après photo). */
export const LIBRARY = { gap: 0.05, board: 0.012, wood: 0x8f8170 }

/**
 * Le mur est de la cuisine (celui de l'escalier), d'après le modèle SketchUp. Le frigo est posé devant, calé contre le retour de mur.
 * Deux niches y sont percées : le cellier (une ouverture de 66 cm sur 2 m, un réduit de 1,04 m de large et 52 cm de profondeur derrière)
 * et, vers les fenêtres, la niche à verres : elle ne s'ouvre qu'à partir de sa tablette en bois (`bottom`), le mur est plein en dessous, sauf un
 * casier carré encadré de bois (`RECESS`).
 */
export const NICHES = [
  // Le trou du frigo : il y rentre presque en entier, sa façade dépasse de 5 cm. Mesuré : le frigo est à 15 cm du mur de la poutre et à 40 cm du cellier.
  { id: 'fridge', x: LAYOUT.fridge.x, width: 0.68, bottom: 0, height: 1.9, inner: 0.68, depth: 0.62 },
  { id: 'cellar', x: LAYOUT.cellar.x, width: 0.66, bottom: 0, height: 2.02, inner: 0.84, depth: 0.52 },
  { id: 'bar', x: 0.97, width: 0.84, bottom: 1, height: 2.05, inner: 0.84, depth: 0.4 },
]
/** Le casier carré sous la niche à verres : un creux en contreplaqué clair, encadré de bois. */
export const RECESS = { width: 0.62, bottom: 0.28, top: 0.86, depth: 0.35 }

/** Un clic sur une ampoule : la souris n'a pas glissé de plus de tant de pixels entre l'appui et le relâchement. */
export const CLICK_SLOP = 5
/**
 * Le zoom : un cran de molette avance la caméra d'une part de la distance à ce qui est sous la souris, entre `least` et `most` (m) : vite dans le jardin, finement de près.
 * `far` : au-delà (m), ou sans rien dessous, c'est la distance prise. Au doigt, le pivot de la vue est replacé sur ce qui est au centre de l'écran (même plage) au début du geste.
 */
export const ZOOM = { share: 0.15, least: 0.1, most: 10, far: 40 }
/** La couleur d'un écran éteint : les deux du bureau et la télé. */
export const SCREEN_OFF = 0x06070a

/**
 * Le reste de la maison, tiré du plan de la maison (`PLAN_ROOMS`) : les pièces qu'on n'a pas meublées, à l'ouest de l'espace de vie. `west` : le
 * mur extérieur ouest (le plan y est à 0, le mur de la télé à 210) ; `middle` : le mur entre la chambre 1 et la salle de bain / le couloir ;
 * `corridorNorth` et `corridorSouth` : les deux murs du couloir (au nord la salle de bain, au sud la chambre 2, dont le mur borne aussi la chambre 1).
 */
/** La salle de bain fait 2,02 m d'est en ouest ; une cloison de 8 cm la sépare de la chambre d'invité (la chambre 1 du plan), qui en fait 2,54. */
const BATH_WEST = ROOM.zMin - 2.02
const GUEST_EAST = BATH_WEST - 0.08
export const REST = {
  // Le mur ouest de la maison : là où finit la chambre d'invité (mesures), à 18 cm près de ce que dit le plan.
  west: GUEST_EAST - 2.54,
  // La chambre d'invité, mesurée : 3,77 m du nord au sud (depuis le mur nord) sur 2,54 m d'est en ouest.
  guestEast: GUEST_EAST,
  // (Mesurée à 3,77 m ; ramenée à 3,84 m pour que le mur entre la chambre d'invité et la chambre 2 soit dans le prolongement du mur du couloir, droit : pas de décalage.)
  guestSouth: LAYOUT.door.x - 0.39,
  // Le couloir des chambres, mesuré : 1,80 m de long (du mur de la télé au mur de la chambre 1) sur 78 cm de large, centré sur sa porte.
  middle: ROOM.zMin - 1.8,
  corridorNorth: LAYOUT.door.x + 0.39,
  corridorSouth: LAYOUT.door.x - 0.39,
  // La salle de bain, mesurée : 2,85 m du nord au sud (depuis le mur nord) sur 2,02 m d'est en ouest (depuis le mur de la cuisine).
  bathSouth: ROOM.xMax - 2.85,
  bathWest: BATH_WEST,
  // La chambre de Matou (la chambre 2 du plan), mesurée : 3,86 m d'est en ouest depuis le mur ouest (sur 3,01 m du nord au sud) ; le
  // reste, jusqu'au mur de la télé, est pris par le placard bleu.
  matouEast: GUEST_EAST - 2.54 + 3.86,
}
/** Après un clic sur un volet de la scène, le temps pendant lequel son changement d'état est animé (au-delà, les volets se placent d'un coup). */
export const SHUTTER_ANIMATE_MS = 15_000
/** L'épaisseur des murs extérieurs de la maison (m). */
export const OUTER_WALL = 0.3

/** L'alcôve des WC, creusée dans le mur épais derrière la cuvette : son milieu le long du mur, sa largeur, son bas, sa hauteur et sa profondeur (m). */
export const WC_ALCOVE = { x: REST.bathSouth + 0.48, width: 0.36, bottom: 1.44, height: 0.56, depth: 0.15 }

/** La fenêtre de la chambre d'invité, dans le mur ouest, derrière son rideau : son milieu le long du mur (x), sa largeur, son bas et sa hauteur (m). */
export const GUEST_WINDOW = { z: 0.1, width: 1.2, bottom: 0.85, height: 1.3 }

/** La fenêtre de la chambre de Matou, dans le mur des baies : à trois vitres, de la taille de celle du salon, centrée dans la pièce (`z` : son milieu le long du mur). */
export const MATOU_WINDOW = { ...LAYOUT.bays.window, z: (REST.west + REST.matouEast) / 2 }

/**
 * Le sas, derrière la porte d'entrée : l'avancée de la maison vers l'est (1,50 m au-delà du mur du bureau). `south` et `north` : ses deux
 * murs longs ; `west` : la porte d'entrée ; `east` : le mur de sa fenêtre. `laundry` : la porte de la buanderie, dans le mur nord ;
 * `door` : la porte qui donne dehors, dans le mur sud, au-delà du bureau ; `window` : la fenêtre du mur est (`z` : son milieu le long du mur).
 */
export const SAS = {
  south: ENTRY.x + 0.06,
  // Mesuré : 1,34 m de large. Son mur nord (côté groupe de la pompe à chaleur) est donc plus au nord que celui de l’entrée.
  north: ENTRY.x + 0.06 + 1.34,
  west: ENTRY.doorZ,
  east: ROOM.zMax + 1.7,
  // (Décalée de 10 cm vers l'est le 1er déc 2026 : de 20 à 90 cm du mur de la porte d'entrée.)
  laundry: [ENTRY.doorZ + 0.2, ENTRY.doorZ + 0.9] as [number, number],
  door: [ROOM.zMax + 0.4, ROOM.zMax + 1.3] as [number, number],
  window: { z: ENTRY.x + 0.06 + 1.34 / 2, width: 0.86, bottom: 1.0, height: 1.0 },
  // Le coin des manteaux : une niche creusée dans le mur nord (un mur extérieur, de 30 cm), de où à où, sa hauteur et sa profondeur.
  nook: [ROOM.zMax + 0.4, ROOM.zMax + 1.25] as [number, number],
  nookTop: 2.15,
  nookDepth: 0.24,
}

/**
 * La maison est surélevée : son sol est à `rise` au-dessus du terrain, sur un muret de soubassement. Le muret est en retrait de `setback`
 * par rapport au nu du mur (l'isolation par l'extérieur, au-dessus, dépasse de lui).
 */
export const BASE = { rise: 0.33, setback: 0.08 }

/** La fenêtre de la salle de bain, dans le mur nord : à 35 cm du mur ouest (à gauche, vue de la pièce) et à 5 cm du mur est (`z` : son milieu le long du mur), son bas et sa hauteur (m). */
export const BATH_WINDOW = { z: (REST.bathWest + 0.35 + ROOM.zMin - 0.05) / 2, width: ROOM.zMin - REST.bathWest - 0.4, bottom: 1.28, height: 1.02 }

/** La porte du couloir, dans le mur de la télé (ouverte) : de où à où le long du mur ; `top` : la hauteur de toutes les portes intérieures. */
export const PASSAGE = { from: LAYOUT.door.x - LAYOUT.door.width / 2, to: LAYOUT.door.x + LAYOUT.door.width / 2, top: 2.05 }

/** Les repères du gros œuvre de l'espace de vie, tirés des cotes ci-dessus. */
export const SHELL = {
  // Entre la cuisine et le salon : le milieu de l'épaisseur du mur, sa face côté salon, et l'endroit où le mur plein laisse la place au bar.
  wallX: KITCHEN.xMin - PARTITION.thickness / 2,
  salonX: KITCHEN.xMin - PARTITION.thickness,
  barStart: ROOM.zMin + PARTITION.wall,
  // Là où commence le retour de mur du frigo.
  returnStart: KITCHEN.zMax - FRIDGE_WALL.length,
  // Le fond de l'entrée, côté frigo : à 1,43 m de la porte, soit 12 cm derrière le mur de l'escalier (son épaisseur).
  entryBack: ENTRY.doorZ - ENTRY.depth,
  // Le dos du mur de l'escalier : derrière la plus profonde de ses niches.
  shellBack: KITCHEN.zMax + Math.max(...NICHES.map((niche) => niche.depth)) + 0.04,
}

/** La porte-fenêtre du salon et la fenêtre du bureau (celle de la bibliothèque), dans le mur des baies : milieu le long du mur, largeur, bas et hauteur (m). */
export const PATIO_DOOR = { ...LAYOUT.bays.door, bottom: 0.05, height: 2.15 }
export const LIBRARY_WINDOW = { z: LAYOUT.libraryWindow.z, width: 1, bottom: 1.05, height: 1.1 }
/** Les baies du mur sud de l'espace de vie, et celles du mur nord de la cuisine (les deux petites fenêtres et celle du coin repas). */
export const SALON_BAYS = [PATIO_DOOR, LAYOUT.bays.window, LIBRARY_WINDOW]
export const KITCHEN_BAYS = [...WINDOWS.z.map((z) => ({ z, width: WINDOWS.width, bottom: WINDOWS.bottom, height: WINDOWS.height })), NOOK_WINDOW]

/**
 * Le poteau d'acier du sas, dehors : un carré de 4 cm entre la fenêtre et le bout du mur, écarté du mur de 10 cm, qui part de la hauteur du
 * haut de la fenêtre et monte d'1,50 m. `x` et `z` : sa place ; `from` : son pied ; `tall` : sa hauteur. Le câble électrique arrive à son sommet.
 */
export const MAST = {
  x: (SAS.window.z + SAS.window.width / 2 + SAS.north + OUTER_WALL) / 2,
  z: SAS.east + OUTER_WALL + 0.12,
  from: SAS.window.bottom + SAS.window.height,
  tall: 1.5,
}
/** Le bouton de la légende des plantes (vue normale seulement), son calque posé sur la scène et ses étiquettes : blanches, bord noir, texte noir. */
export const LEGEND_LABEL = 'Légende'
/** Le bouton des projets (ce qui n'existe pas encore : pergola, terrasse en ipé et salon de jardin, mobilier de la chambre de Matou) : montrés à l'ouverture. */
export const PROJECTS_LABEL = 'Projets'
/** Le bouton du champ de vision des caméras (vue Matrix seulement). */
export const FIELDS_LABEL = 'Champ des caméras'
/** Les traits de liaison montrés (vue Matrix) : aucun (au départ), ceux de la box, des deux cartes ESP32, du pont Hue ou de la box de la télé. */
export type LinkGroup = 'none' | 'freebox' | 'esp' | 'hue' | 'player'
/** La relecture de la prise du frigo (son trait de la box, vue Matrix). */
export const FRIDGE_POLL_MS = 30_000
export const LINKS_LABEL = 'Liaisons'
export const LINK_OPTIONS: { id: LinkGroup; label: string }[] = [
  { id: 'none', label: 'Rien' },
  { id: 'freebox', label: 'Box' },
  { id: 'esp', label: 'ESP32' },
  { id: 'hue', label: 'Hue' },
  { id: 'player', label: 'TV box' },
]
/**
 * Le projecteur d'une caméra, allumé (vue 3D) : sa couleur, la force et la portée (m) de sa lumière, son ouverture (rad) ; `halo` : le rayon (m) et la couleur
 * du disque à l'objectif, visibles sur fond clair comme sur fond noir.
 */
export const SPOTLIGHT = { color: 0xfff1d0, intensity: 120, distance: 18, angle: 0.75, halo: { radius: 0.08, color: 0xffc83d } }
/** L'ouverture d'une RLC-810A (degrés, objectif fixe), prise pour toute caméra sans entrée dans `CAMERA_FIELDS`. */
export const CAMERA_FIELD = { horizontal: 87, vertical: 44 }
/** Les RLC-811A (zoom optique), au grand angle ; `trimRight`, `trimLeft` : des degrés retirés du côté droit ou gauche de la caméra (ce qu'un obstacle lui cache). */
export const CAMERA_FIELDS: Record<string, { horizontal: number; vertical: number; trimRight?: number; trimLeft?: number }> = {
  'voliere-toit': { ...CAMERA_FIELD, trimLeft: 10 },
  pommier: { horizontal: 105, vertical: 55 },
  portail: { horizontal: 105, vertical: 55 },
  'pommier-inverse': { ...CAMERA_FIELD, trimRight: 17, trimLeft: 5 },
  potager: { ...CAMERA_FIELD, trimRight: 5 },
}
/** Les caméras sans champ dessiné : les deux de la volière (elles ne regardent que la cage). */
export const CAMERA_FIELD_NONE = ['voliere-exterieur', 'voliere-interieur']
/** Jusqu'où la pyramide de vue est dessinée (mètres) : assez pour atteindre les limites du terrain, qui la coupent (`fieldLimits` de `fields.ts`). */
export const CAMERA_FIELD_RANGE = 30
/** Le haut du champ dessiné : la hauteur de la maison (plafond et dalle, m). */
export const CAMERA_FIELD_TOP = ROOM.height + 0.25
/** Le nombre de cordes qui approchent l'arc de la haie côté rue. */
export const CAMERA_FIELD_ARC = 10
export const CAMERA_FIELD_COLOR = 0x38bdf8
export const LEGEND_LAYER_CLASS = 'pointer-events-none absolute inset-0 overflow-hidden'
export const LEGEND_LABEL_CLASS = 'absolute left-0 top-0 whitespace-nowrap rounded border border-black bg-white px-1.5 py-0.5 text-xs text-black'

/** Ce que commande chaque carte ESP32 du bureau (`userData.espBoard`), par clé de volet (`SHUTTER_KEYS`) : la carte Somfy la cuisine, la carte des servos les trois volets Nice. Un clic sur la carte tire un trait vers chacun. */
/** La clim dont le module WiFi relaie le groupe extérieur de la pompe à chaleur (sa puissance, la température du dehors). */
export const HEAT_PUMP_UNIT = 'chambre-matou'
export const ESP_CONTROLS: Record<string, string[]> = { shutters: ['cuisine'], servos: ['salon', 'pc', 'porte'] }
/** La couleur du trait de la carte vers ce qu'elle commande. */
export const ESP_LINK_COLOR = 0xffffff

/**
 * Les câbles dessinés en mode édition : tous partent du coin intérieur droit de la maison quand on regarde le bureau (la façade sud aux baies, `ROOM.xMin`, et le mur est du bureau, `ROOM.zMax`), à terre,
 * et avancent par pas de 5 cm. Les directions sont celles de qui regarde le bureau (vers +z) : droite = −x, gauche = +x, avant = +z (vers le mur), arrière = −z.
 */
export const CABLE_START: [number, number, number] = [ROOM.xMin + 0.05, 0.03, ROOM.zMax - 0.05]
export const CABLE_STEP = 0.05
export const CABLE_DIRECTIONS = { up: [0, 1, 0], down: [0, -1, 0], left: [1, 0, 0], right: [-1, 0, 0], forward: [0, 0, 1], backward: [0, 0, -1] } as const
export type CableDirection = keyof typeof CABLE_DIRECTIONS
/** Le rayon d'un câble (6 mm) et sa couleur : un rose tirant sur le rouge (le réseau câblé, RJ45). */
export const CABLE_RADIUS = 0.006
export const CABLE_COLOR = 0xff3d81

/** Le mode édition des câbles : le bouton, les six flèches (dans l'ordre où elles s'affichent) et les textes. */
export const CABLES_LABEL = 'Câbles'
export const CABLE_ADD_LABEL = 'Ajouter un câble'
export const CABLE_DONE_LABEL = 'Fini'
export const CABLE_UNDO_LABEL = 'Annuler'
export const CABLE_DELETE_LABEL = 'Supprimer'
export const CABLE_EDIT_LABEL = (rank: number): string => `Câble ${rank}`
export const CABLE_FOCUS_LABEL = 'Zoom sur le bout'
export const CABLE_MOVES: { id: CableDirection; label: string }[] = [
  { id: 'up', label: '↑ Monter' },
  { id: 'down', label: '↓ Descendre' },
  { id: 'left', label: '← Gauche' },
  { id: 'right', label: '→ Droite' },
  { id: 'forward', label: '↗ Avant' },
  { id: 'backward', label: '↙ Arrière' },
]
export const CABLES_COUNT_TEXT = (count: number): string => (count === 0 ? 'Aucun câble' : count === 1 ? '1 câble' : `${count} câbles`)
export const CABLES_HINT = 'Chaque câble part du coin à droite quand on regarde le bureau, à terre. Chaque flèche l’allonge de 5 cm ; droite, gauche, avant et arrière sont ceux de qui regarde le bureau.'

/** Le jaune du pont Hue en vue Matrix, et celui de ses traits vers les lampes. */
const HUE_COLOR = 0xffd400
/** Les traits du pont Hue vers les lampes : jaune allumée, gris éteinte, rouge injoignable. */
export const HUE_LINK_COLORS = { on: HUE_COLOR, off: 0x8a8f98, unreachable: 0xff2a1f }
/** Les traits de la box : vert quand l'appareil répond, orange quand une clim est éteinte, rouge quand il ne répond pas. */
export const REACH_COLORS = { on: 0x2fd45a, off: 0xff9a1f, down: 0xff2a1f }

/** Le switch PoE de chaque caméra (le 1 par défaut) : les trois caméras du second switch (`SWITCH2_PORTS`). Avec son port, il dit quel voyant de quel switch s'allume. */
export const CAMERA_SWITCH: Record<string, 1 | 2> = { 'voliere-toit': 2, potager: 2, portail: 2 }

// Durée (ms) du glissement du pivot vers le point cliqué.
export const PIVOT_GLIDE_MS = 300
