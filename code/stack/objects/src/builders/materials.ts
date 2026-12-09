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
