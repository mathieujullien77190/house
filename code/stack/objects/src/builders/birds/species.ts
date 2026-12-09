import type { AnimatedKind } from './types'

/** Chaque espèce : son nom et sa longueur réelle (m), bec à queue ; l'échelle de l'animal est son rapport à la longueur de son modèle. */
export const SPECIES: Record<AnimatedKind, { name: string; length: number }> = {
  sparrow: { name: 'Moineau', length: 0.15 },
  greatTit: { name: 'Mésange charbonnière', length: 0.14 },
  crestedTit: { name: 'Mésange huppée', length: 0.12 },
  goldfinch: { name: 'Chardonneret', length: 0.13 },
  pigeon: { name: 'Pigeon ramier', length: 0.4 },
  fox: { name: 'Renard', length: 0.85 },
}
