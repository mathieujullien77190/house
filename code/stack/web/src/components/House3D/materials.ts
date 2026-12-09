import * as THREE from 'three'
import { bedroomMaterials, decorMaterials, nightCurtain } from '@house/objects/materials'
import { COLORS } from './constants'
import { standard, woodTexture } from './primitives'
import { butcherTexture, lambrisTexture, terracottaTexture, tileTexture } from './textures'

// Les recettes qui reviennent d'un jeu de matériaux à l'autre sont dans le paquet `@house/objects` (chaque appel rend un nouvel exemplaire).
export { faceted, mirrorGlass, oldBrass } from '@house/objects/materials'

/** Les textures du gros œuvre : le lambris du plafond, et le carrelage de la crédence (copié pour chaque pan : sa répétition dépend des cotes). */
export const kitchenMaps = () => ({ lambris: lambrisTexture(), tile: tileTexture() })

export type KitchenMaps = ReturnType<typeof kitchenMaps>

/** Les matériaux de la cuisine et du gros œuvre, créés une fois par scène. */
export const kitchenMaterials = (maps: KitchenMaps) => ({
  lambris: standard(maps.lambris, 0.85),
  plaster: standard(0xf7f5f1, 0.95),
  beam: standard(woodTexture(COLORS.beam, 41), 0.6),
  skirting: standard(woodTexture(COLORS.skirting, 41), 0.6),
  door: standard(COLORS.cabinet, 0.5),
  carcass: standard(COLORS.carcass, 0.7),
  plinth: standard(COLORS.plinth, 0.8),
  worktop: standard(butcherTexture(), 0.5),
  sink: standard(COLORS.sink, 0.1),
  drain: standard(0x2a2d31, 0.5, 0.4),
  brass: standard(COLORS.brass, 0.3, 0.9),
  hob: standard(COLORS.hob, 0.08, 0.1),
  hobRing: standard(COLORS.hobRing, 0.4),
  steel: standard(COLORS.steel, 0.3, 0.85, THREE.DoubleSide),
  nickel: standard(COLORS.nickel, 0.3, 0.9, THREE.DoubleSide),
  ovenGlass: standard(COLORS.ovenGlass, 0.05, 0.2),
  wall: standard(COLORS.wall, 0.95),
  tile: standard(maps.tile, 0.4),
  // Ce qu'on voit dans les joints du parquet.
  floor: standard(0xc8a070, 0.9),
  shelf: standard(woodTexture(COLORS.shelf, 53), 0.6),
  bracket: standard(COLORS.bracket, 0.6),
  windowFrame: standard(COLORS.window, 0.5),
  blind: standard(COLORS.blind, 0.9),
  glass: new THREE.MeshStandardMaterial({ color: COLORS.glass, roughness: 0.1, transparent: true, opacity: 0.14 }),
  lamp: standard(COLORS.lamp, 0.5, 0, THREE.DoubleSide),
  bottle: standard(COLORS.bottle, 0.2),
})

export type KitchenMaterials = ReturnType<typeof kitchenMaterials>

/** Les matériaux des meubles et du décor (hors cuisine), créés une fois par scène. */
export const furnitureMaterials = () => ({
  // Ceux des meubles et du décor qui sont aussi des objets à part.
  ...decorMaterials(),
  // Les lames et la tablette du claustra de l'entrée : au ton du plan de travail de la cuisine (`COLORS.worktop`).
  claustra: standard(woodTexture(COLORS.worktop, 37), 0.6),
  // Les lames des volets : blanc cassé, un peu lumineuses d'elles-mêmes pour ne pas virer au noir quand il fait sombre dehors.
  slat: new THREE.MeshStandardMaterial({ color: 0xe6e8ea, roughness: 0.7, emissive: 0xe6e8ea, emissiveIntensity: 0.25 }),
})

export type FurnitureMaterials = ReturnType<typeof furnitureMaterials>

/** Les matériaux de la chambre d'invité, de la salle de bain et du sas, créés une fois par scène. */
export const roomMaterials = () => ({
  // Ceux des meubles des chambres, qui sont aussi des objets à part.
  ...bedroomMaterials(),
  oak: standard(woodTexture(0xc08a4a, 103), 0.6),
  // L'étagère de la salle de bain : l'ancien ton du plan de travail (0xdba84a à l'écran ; voir `COLORS.worktop` pour la couleur donnée à `woodTexture`).
  pine: standard(woodTexture(0xeed493, 107), 0.6),
  blueWall: standard(0x1f4a6e, 0.85),
  groove: standard(0x173a57, 0.9),
  curtain: nightCurtain(),
  chrome: standard(0xc9ccd0, 0.2, 0.9),
  green: standard(0xa3b79c, 0.85),
  line: standard(0xdfe3e6, 0.6),
  glass: new THREE.MeshStandardMaterial({ color: 0xd4e4f2, roughness: 0.05, transparent: true, opacity: 0.18 }),
  frosted: standard(0xdce9ee, 0.4),
  stone: standard(0xece8dc, 0.7),
  cream: standard(0xf0e8c8, 0.95),
})

export type RoomMaterials = ReturnType<typeof roomMaterials>

/** Les matériaux du jardin, créés une fois par scène. */
export const gardenMaterials = () => ({
  grass: standard(0x6f9a4a, 1, 0, THREE.DoubleSide),
  // Dehors, tout ce qui est carrelé (la terrasse, le pavage, le sol de la cage, le chemin du portillon) l'est en terre cuite.
  terrace: standard(terracottaTexture(), 0.85, 0, THREE.DoubleSide),
  concrete: standard(0xb9b9b4, 0.9, 0, THREE.DoubleSide),
  hedge: standard(0x2f5a2c, 1),
  iron: standard(0x2a2d31, 0.6, 0.4),
  // Le béton des marches entre les deux niveaux du jardin, et celui des murets bas.
  riser: standard(0xa9a79f, 0.95),
  wall: standard(0xa9a79f, 0.95),
  // Du douglas : un bois clair, proche du pin (les poteaux et les pans de la cage, les bacs).
  post: standard(woodTexture(0xdcb98a, 131), 0.8),
  soil: standard(0x4a2e22, 1),
})

export type GardenMaterials = ReturnType<typeof gardenMaterials>
