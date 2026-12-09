import * as THREE from 'three'
import { standard, woodTexture } from './primitives'

// Les recettes de matériaux partagées par les objets et par la maison : chaque appel rend un nouvel exemplaire.

/** Le blanc des menuiseries et des meubles blancs. */
export const whitePaint = (): THREE.MeshStandardMaterial => standard(0xf4f4f1, 0.6)
/** L'acier sombre des pieds de meubles et des tringles. */
export const darkSteel = (): THREE.MeshStandardMaterial => standard(0x1a1c1f, 0.45, 0.7)
/** Le bleu nuit des rideaux. */
export const nightCurtain = (): THREE.MeshStandardMaterial => standard(0x1b2848, 0.95)
/** Le laiton vieilli des douilles, du robinet de la niche et de la poignée de la porte d'entrée. */
export const oldBrass = (): THREE.MeshStandardMaterial => standard(0xb08d3a, 0.4, 0.7)
/** La glace d'un miroir. */
export const mirrorGlass = (): THREE.MeshStandardMaterial => standard(0xb9c4cc, 0.1, 0.8)
/** Un matériau à facettes (arbres et plantes du jardin). */
export const faceted = (color: number, roughness: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness, flatShading: true })

/** Les matériaux des meubles qui sont aussi des objets à part (canapé, fauteuil, tables, chaises, frigo). */
export const livingMaterials = () => ({
  sofa: standard(0x4a3128, 0.95),
  red: standard(0xb3262a, 0.9),
  orange: standard(0xe39030, 0.9),
  metal: darkSteel(),
  woodOld: standard(woodTexture(0x91603a, 11), 0.6),
  woodDark: standard(woodTexture(0x6b4429, 23), 0.6),
  leather: standard(0x6b3a22, 0.5),
  chairOrange: standard(0xd9822b, 0.85),
  black: standard(0x15171a, 0.45, 0.3),
})

export type LivingMaterials = ReturnType<typeof livingMaterials>

/** Les matériaux des meubles et du décor des pièces de vie, au-delà de `livingMaterials`. */
export const decorMaterials = () => ({
  ...livingMaterials(),
  // Le bois de la table de la salle à manger, plus clair : son plateau et ses poutres.
  tableTop: standard(woodTexture(0xb08458, 29), 0.6),
  tableBeam: standard(woodTexture(0x9c6c42, 31), 0.6),
  woodLight: standard(woodTexture(0xc08a4a, 37), 0.6),
  wicker: standard(0xcaa46a, 0.9, 0, THREE.DoubleSide),
  wickerDark: standard(0x2a2118, 0.9),
  chairBlue: standard(0x24385c, 0.85),
  curtain: nightCurtain(),
  white: whitePaint(),
  glass: new THREE.MeshStandardMaterial({ color: 0xd4e4f2, roughness: 0.05, transparent: true, opacity: 0.14 }),
  shutter: standard(0xdfe3e6, 0.6),
  bulb: new THREE.MeshBasicMaterial({ color: 0xffe2b0 }),
  rug: standard(0xd6d6d2, 1),
  clock: standard(0xf2ede0, 0.6),
  frame: standard(0x8d8794, 0.7),
  plant: standard(0x3d6b3a, 0.8),
})

export type DecorMaterials = ReturnType<typeof decorMaterials>

/** Les matériaux des meubles des chambres. */
export const bedroomMaterials = () => ({
  white: whitePaint(),
  black: standard(0x15171a, 0.5, 0.3),
  acacia: standard(woodTexture(0xa0622f, 101), 0.55),
  navy: standard(0x232a52, 0.9),
  burgundy: standard(0x6b2434, 0.95),
  metal: darkSteel(),
  wicker: standard(0xd9b676, 0.9, 0, THREE.DoubleSide),
  bulb: new THREE.MeshBasicMaterial({ color: 0xfff1cf }),
})

export type BedroomMaterials = ReturnType<typeof bedroomMaterials>
