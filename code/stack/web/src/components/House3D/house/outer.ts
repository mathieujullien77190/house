import * as THREE from 'three'
import { downpipe, entryLantern } from '@house/objects/house'
import { spread } from '@/components/House3D/place'
import { BASE, BATH_WINDOW, ENTRY, GUEST_WINDOW, KITCHEN_BAYS, MAST, MAST_CAMERA, MATOU_WINDOW, NOOK_WINDOW, OUTER_WALL, PASSAGE, REST, ROOM, SALON_BAYS, SAS, WINDOWS } from '@/components/House3D/constants'
import { LOW } from '@/components/House3D/garden/constants'
import { SITE } from '@/components/House3D/garden/layout'
import { box, cylinder, facing, standard } from '@/components/House3D/primitives'
import { reolink } from '@/components/House3D/reolink'
import { stoneWallTexture, terracottaTexture } from '@/components/House3D/textures'
import type { Area, Bay, Gap, Shell } from './walls'

/**
 * Les murs extérieurs de la maison : 30 cm d'épaisseur, pleins (vus des deux côtés), posés juste derrière les pans intérieurs et percés
 * aux fenêtres et à la porte d'entrée. `axis` : le sens du mur ; `inner` : sa face intérieure ; `out` : de quel côté est le dehors.
 */
const outerKit = (group: THREE.Group) => {
  const { height } = ROOM
  // Le crépi crème de la façade (l'isolation extérieure), le soubassement de pierres dessous (un opus incertum, `stoneWallTexture`), et le blanc des appuis de fenêtre.
  const outerMaterial = standard(0xeadfc6, 0.9)
  // Chaque muret tire ses pierres de sa propre graine.
  let walls = 0
  const sillMaterial = standard(0xf4f4f1, 0.6)
  // `rendered` : le soubassement de ce mur est crépi comme la façade (sous la fenêtre du sas), pas en pierres.
  const outer = (axis: 'x' | 'z', from: number, to: number, inner: number, out: 1 | -1, bays: Bay[] = [], corners: [boolean, boolean] = [false, false], rendered = false) => {
    const across = inner + out * (OUTER_WALL / 2 + 0.002)
    const piece = (start: number, end: number, bottom: number, top: number) => {
      if (end - start < 0.001 || top - bottom < 0.001) return
      const along = (start + end) / 2
      const middle = (bottom + top) / 2
      group.add(axis === 'z' ? box(OUTER_WALL, top - bottom, end - start, outerMaterial, across, middle, along) : box(end - start, top - bottom, OUTER_WALL, outerMaterial, along, middle, across))
    }
    // Dessous, le muret de soubassement, du terrain au sol de la maison : en pierres, en retrait du nu du mur, d'un seul tenant sous les baies.
    const baseThick = OUTER_WALL - BASE.setback
    const baseAcross = inner + out * (baseThick / 2 + 0.002)
    // À un angle de la maison (`corners` : le bout de départ, le bout d'arrivée), le muret s'arrête lui aussi en retrait : il tourne le coin d'équerre avec son voisin.
    const baseFrom = from + (corners[0] ? BASE.setback : 0)
    const baseTo = to - (corners[1] ? BASE.setback : 0)
    // Il descend jusqu'au sol le plus bas autour de la maison (la bande de béton du nord, `LOW` sous le terrain) : les pierres vont jusqu'en bas partout ; ailleurs, le bas est sous terre.
    const baseTall = BASE.rise + LOW
    // Une image par muret, à sa taille : ses pierres ne se répètent pas.
    walls += 1
    const baseMaterial = rendered ? outerMaterial : standard(stoneWallTexture(baseTo - baseFrom, baseTall, 400 + walls), 0.95)
    group.add(axis === 'z' ? box(baseThick, baseTall, baseTo - baseFrom, baseMaterial, baseAcross, -baseTall / 2, (baseFrom + baseTo) / 2) : box(baseTo - baseFrom, baseTall, baseThick, baseMaterial, (baseFrom + baseTo) / 2, -baseTall / 2, baseAcross))
    let cursor = from
    for (const bay of [...bays].sort((a, b) => a.z - b.z)) {
      const start = bay.z - bay.width / 2
      const end = bay.z + bay.width / 2
      piece(cursor, start, 0, height)
      piece(start, end, 0, bay.bottom)
      piece(start, end, bay.bottom + bay.height, height)
      // Dehors, pas de cadre autour des fenêtres : seulement, en bas, un rebord blanc horizontal qui couvre le mur dans toute son épaisseur (du nu intérieur au dehors) et déborde de 4 cm.
      if (bay.bottom > 0.3) {
        const deep = OUTER_WALL + 0.04
        const sillAcross = inner + out * (deep / 2 + 0.002)
        group.add(axis === 'z' ? box(deep, 0.03, bay.width + 0.06, sillMaterial, sillAcross, bay.bottom + 0.005, bay.z) : box(bay.width + 0.06, 0.03, deep, sillMaterial, bay.z, bay.bottom + 0.005, sillAcross))
      }
      cursor = end
    }
    piece(cursor, to, 0, height)
  }
  return { outer, outerMaterial }
}

type OuterWall = ReturnType<typeof outerKit>['outer']

/**
 * Le sas : l'avancée derrière la porte d'entrée. Ses murs intérieurs (la porte d'entrée à l'ouest, la porte de la buanderie au nord, la
 * porte du dehors au sud, la fenêtre à l'est), son plafond de lambris et son parquet (le même qu'au salon) ; puis ses trois murs extérieurs.
 */
const sasShell = (shell: Shell, outer: OuterWall, outerMaterial: THREE.Material): void => {
  const { group, materials, floors, sill, wall, slab, pierced, gapped, solid } = shell
  const { zMax, height } = ROOM
  const sasArea: Area = [SAS.south, SAS.north, SAS.west, SAS.east]
  // Le mur de la porte d'entrée fait 5 cm : plein, percé de la porte, son pan côté sas posé sur sa face.
  const entryDoorGap: Gap = [ENTRY.doorX - ENTRY.doorWidth / 2, ENTRY.doorX + ENTRY.doorWidth / 2]
  gapped('x', SAS.south, SAS.north, SAS.west + 0.05, 1, [entryDoorGap])
  solid('x', SAS.south, SAS.north, SAS.west, SAS.west + 0.05, [entryDoorGap], sill)
  // Le mur nord : la porte de la buanderie, puis la niche des manteaux (le pan s'arrête à ses bords et reprend au-dessus).
  gapped('z', SAS.west, SAS.nook[0], SAS.north, -1, [SAS.laundry])
  wall('z', SAS.nook[0], SAS.nook[1], SAS.north, -1, SAS.nookTop)
  wall('z', SAS.nook[1], SAS.east, SAS.north, -1)
  gapped('z', zMax, SAS.east, SAS.south, 1, [SAS.door])
  pierced('x', SAS.south, SAS.north, SAS.east, -1, [SAS.window])
  slab(materials.lambris, height, false, sasArea)
  slab(materials.floor, -0.0005, true, sasArea)
  floors.push(sasArea)
  // Sous la fenêtre du sas, le mur sous l'isolation est crépi, pas en pierres.
  outer('x', SAS.south - OUTER_WALL, SAS.north + OUTER_WALL, SAS.east, 1, [SAS.window], [true, true], true)
  // Dehors, à la hauteur du haut de cette fenêtre, entre elle et le bout du mur (à droite pour qui la regarde du dehors), un poteau
  // d'acier carré de 4 cm monte d'1,50 m et dépasse le mur ; il en est écarté de 10 cm, tenu par deux pattes.
  const steel = standard(0x8f9499, 0.4, 0.8)
  group.add(box(0.04, MAST.tall, 0.04, steel, MAST.x, MAST.from + MAST.tall / 2, MAST.z))
  for (const y of [MAST.from + 0.05, ROOM.height - 0.08]) group.add(box(0.03, 0.01, 0.1, steel, MAST.x, y, MAST.z - 0.07))
  // Sur ce poteau, à la hauteur du haut du mur, une caméra Reolink regarde la cage à perruches : son milieu, à hauteur de perchoir (le jardin est plus bas que le
  // sol de la maison).
  group.add(reolink(new THREE.Vector3(MAST.x, ROOM.height - 0.05, MAST.z + 0.045), new THREE.Vector3(SITE.middleX, 1.2 - BASE.rise, (SITE.cageZ1 + SITE.cageZ2) / 2), MAST_CAMERA))
  outer('z', zMax + OUTER_WALL, SAS.east, SAS.south, -1, [{ z: (SAS.door[0] + SAS.door[1]) / 2, width: SAS.door[1] - SAS.door[0], bottom: 0, height: PASSAGE.top }])
  // Le mur extérieur nord est creusé par la niche : il n'en reste, derrière elle, qu'une peau de quelques centimètres.
  const nookMiddle = (SAS.nook[0] + SAS.nook[1]) / 2
  const nookWide = SAS.nook[1] - SAS.nook[0]
  outer('z', zMax + OUTER_WALL, SAS.east, SAS.north, 1, [{ z: nookMiddle, width: nookWide, bottom: 0, height: SAS.nookTop }])
  const skin = OUTER_WALL - SAS.nookDepth
  group.add(box(skin, SAS.nookTop, nookWide, outerMaterial, SAS.north + 0.002 + OUTER_WALL - skin / 2, SAS.nookTop / 2, nookMiddle))
}

/** Une tache de lumière douce (un dégradé rond, sans canevas), qui s'ajoute à la couleur du mur. */
const glowTexture = (): THREE.DataTexture => {
  const size = 64
  const data = new Uint8Array(size * size * 4).fill(255)
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const away = Math.hypot(x - (size - 1) / 2, y - (size - 1) / 2) / (size / 2)
      data[(y * size + x) * 4 + 3] = Math.round(255 * Math.max(0, 1 - away) ** 1.5)
    }
  }
  const texture = new THREE.DataTexture(data, size, size)
  texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

/**
 * Le halo de la lanterne sur son mur : la lampe du dehors n'éclaire que le jardin (`layers.ts`), ce voile de sa couleur éclaire le mur autour.
 * Il reste du genre du gros œuvre (hors du groupe `garden`), pour être dessiné avec le mur et par-dessus lui. Caché tant que la lampe est éteinte.
 */
const lanternHalo = (group: THREE.Group): void => {
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.8), new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false }))
  halo.position.set(SAS.south - OUTER_WALL - 0.012, 1.9, (SAS.door[1] + SAS.east) / 2)
  halo.rotation.y = -Math.PI / 2
  halo.userData.halo = 'entrée dehors'
  halo.userData.noShadow = true
  halo.visible = false
  group.add(halo)
}

/** La lanterne de l'entrée (`entryLantern`), sur le mur du sas à droite de sa porte, vers 1,80 m, tournée vers le dehors. */
const lanternByDoor = (group: THREE.Group): void => {
  const lantern = entryLantern()
  // Son ampoule est la lampe « Entrée dehors » de la maison.
  lantern.traverse((part) => {
    if (part.userData.fixture === true) part.userData.fixtureName = 'entrée dehors'
  })
  lantern.position.set(SAS.south - OUTER_WALL - 0.002, 1.8, (SAS.door[1] + SAS.east) / 2)
  group.add(facing(lantern, -1, 0))
}

/** Deux marches carrelées devant la porte du sas : le sol de la maison est plus haut que le terrain (côté baies, la terrasse est surélevée : `garden/ground.ts`). */
const entrySteps = (group: THREE.Group): void => {
  const z = (SAS.door[0] + SAS.door[1]) / 2
  const wide = SAS.door[1] - SAS.door[0] + 0.3
  // Carrelées de la même terre cuite que la terrasse (le motif d'un mètre est ramené à la taille du dessus de la marche).
  const tiles = terracottaTexture()
  tiles.repeat.set(0.3, wide)
  const tiled = standard(tiles, 0.85)
  for (const [index, tall] of [BASE.rise, BASE.rise / 2].entries()) group.add(box(0.3, tall, wide, tiled, SAS.south - OUTER_WALL - 0.15 - index * 0.3, tall / 2 - BASE.rise, z))
  // À côté des marches, côté est, contre le mur du sas : un bloc de crépi crème de 45 cm sur 45, coiffé de carreaux de terre cuite, qui monte 10 cm au-dessus du seuil.
  const block = { wide: 0.45, deep: 0.45, top: 0.1, z: z + wide / 2 + 0.225 }
  // (Il va jusqu'au soubassement, en retrait sous le crépi : pas de jour entre eux.)
  const face = SAS.south - OUTER_WALL + BASE.setback - 0.002
  const blockTiles = terracottaTexture()
  blockTiles.repeat.set(block.deep, block.wide)
  group.add(
    box(block.deep, block.top + BASE.rise - 0.02, block.wide, standard(0xeadfc6, 0.9), face - block.deep / 2, (block.top - 0.02 - BASE.rise) / 2, block.z),
    box(block.deep + 0.01, 0.02, block.wide + 0.01, standard(blockTiles, 0.85), face - block.deep / 2, block.top - 0.01, block.z),
  )
  // Dans le soubassement de la façade est, 90 cm au sud des marches : la petite grille d'aération de la cave (un cadre brun, un grillage fin sombre), et le tube blanc qui descend à côté.
  const wallFace = ROOM.zMax + OUTER_WALL - BASE.setback + 0.002
  const grid = { x: SAS.south - OUTER_WALL - 0.6 - 0.9, wide: 0.42, tall: 0.2, y: -0.14 }
  group.add(
    box(grid.wide + 0.04, grid.tall + 0.04, 0.015, standard(0x5a4630, 0.8), grid.x, grid.y, wallFace + 0.0075),
    box(grid.wide, grid.tall, 0.01, standard(0x1f1a16, 0.9), grid.x, grid.y, wallFace + 0.017),
    cylinder(0.012, 0.012, BASE.rise - 0.03, standard(0xf2f2ee, 0.5), grid.x - grid.wide / 2 - 0.06, -BASE.rise / 2 - 0.015, wallFace + 0.02, 10),
  )
}

/** Une descente d'eau (`downpipe`) en (x, z), contre son mur : du haut du mur jusque dans le sol. */
const pipeAt = (group: THREE.Group, x: number, z: number): void => spread(group, downpipe({ top: ROOM.height - 0.1, bottom: -BASE.rise - 0.1 }), x, 0, z)

/**
 * Les descentes d'eau : celle du mur nord (d'après la photo), entre les deux fenêtres de la cuisine, avec le robinet du jardin ; et la même sur
 * le côté nord du sas d'entrée (face à la pompe à chaleur), à 20 cm de l'angle côté pompe à chaleur.
 */
const gutter = (group: THREE.Group): void => {
  const wall = ROOM.xMax + OUTER_WALL
  // Pile entre les deux petites fenêtres de la cuisine.
  const z = (WINDOWS.z[0] + WINDOWS.z[1]) / 2
  pipeAt(group, wall + 0.045, z)
  // Son pied part dans l'évacuation : un carré de béton posé dans un trou (le liseré sombre), au ras de la bande de béton du nord.
  const ground = -BASE.rise - LOW
  group.add(box(0.32, 0.006, 0.32, standard(0x1f1a16, 0.9), wall + 0.07, ground + 0.001, z), box(0.26, 0.012, 0.26, standard(0xa9a69e, 0.95), wall + 0.07, ground + 0.003, z))
  pipeAt(group, SAS.north + OUTER_WALL + 0.047, ROOM.zMax + OUTER_WALL + 0.2)
  // À 1 m de la descente, du côté du soupirail, sur le soubassement : le robinet du jardin (un col de cygne en laiton et sa poignée rouge).
  const face = wall - BASE.setback
  const brass = standard(0xb08d3a, 0.4, 0.7)
  const tap = { y: -BASE.rise + 0.2, z: z + 1 }
  group.add(
    box(0.1, 0.03, 0.03, brass, face + 0.05, tap.y, tap.z),
    box(0.025, 0.06, 0.025, brass, face + 0.095, tap.y - 0.035, tap.z),
    box(0.012, 0.012, 0.06, standard(0xc0392b, 0.5), face + 0.06, tap.y + 0.03, tap.z),
  )
}

/**
 * Les murs extérieurs : l'ouest (chambres), le sud (chambre 2 et baies du salon), le nord (chambre 1, salle de bain, fenêtres de la cuisine,
 * escalier), puis l'est en trois morceaux : le mur du bureau, le sas (en avancée) et le mur de l'escalier.
 */
export const outerWalls = (shell: Shell): void => {
  const { xMin, xMax, zMax } = ROOM
  const { outer, outerMaterial } = outerKit(shell.group)
  outer('x', xMin - OUTER_WALL, xMax + OUTER_WALL, REST.west, -1, [GUEST_WINDOW], [true, true])
  outer('z', REST.west, zMax + OUTER_WALL, xMin, -1, [MATOU_WINDOW, ...SALON_BAYS], [false, true])
  outer('z', REST.west, zMax + OUTER_WALL, xMax, 1, [BATH_WINDOW, ...KITCHEN_BAYS], [false, true])
  // Sous la fenêtre du coin repas, dans le soubassement : le soupirail de la cave, petit : un cadre clair, une vitre sombre et trois barreaux.
  const face = xMax + OUTER_WALL - BASE.setback + 0.002
  const vent = { z: NOOK_WINDOW.z, wide: 0.55, tall: 0.2, y: -BASE.rise / 2 }
  const frame = standard(0xf1efe8, 0.6)
  shell.group.add(box(0.03, vent.tall + 0.06, vent.wide + 0.06, frame, face + 0.012, vent.y, vent.z), box(0.02, vent.tall, vent.wide, standard(0x14181c, 0.2, 0.3), face + 0.026, vent.y, vent.z))
  for (const bar of [-1, 0, 1]) shell.group.add(box(0.012, vent.tall, 0.012, standard(0x2a2c2f, 0.5, 0.5), face + 0.036, vent.y, vent.z + bar * (vent.wide / 3)))
  outer('x', xMin, ENTRY.x + 0.05, zMax, 1)
  sasShell(shell, outer, outerMaterial)
  // Les marches et la lanterne de l'entrée sont dehors : leur groupe porte le genre `garden`, pour être éclairées comme le jardin (pas par les lampes de la maison, voir `layers.ts`).
  const outside = new THREE.Group()
  outside.name = 'garden'
  shell.group.add(outside)
  entrySteps(outside)
  lanternByDoor(outside)
  lanternHalo(shell.group)
  gutter(outside)
  outer('x', SAS.north + 0.01, xMax, zMax, 1)
}
