import type { AnimatedPlan } from './script'
import type { Spots } from './spots'

// Les types des modèles animés sont dans le paquet `@house/objects`, avec les modèles et leurs données.
export type { AnimatedKind, AnimatedPose, BirdData, ClipName, Frame, MeshData, Posture } from '@house/objects/birds/types'

/** La vie d'un oiseau dans ce jardin, tirée avec `draw` ; null si le jardin n'a pas ce qu'il lui faut. */
export type Planner = (spots: Spots, draw: () => number) => AnimatedPlan | null
