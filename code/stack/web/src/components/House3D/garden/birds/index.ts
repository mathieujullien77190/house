import * as THREE from 'three'
import { createAnimated } from './animated/bird'
import { createBird } from './bird'
import { FLOCK, SEED_STEP, WOODPECKER_MODEL, SPECIES } from './constants'
import { placesOf } from './places'
import { woodpeckerPlan } from './plans/woodpecker'
import type { BirdKind, Flock, LiveBird, ModelKind, PlanInput, PlanMaker, Places } from './types'

export type { BirdKind, Flock, LiveBird } from './types'

/** La vie de chaque espèce bâtie sur le corps commun. */
const PLANS: Record<ModelKind, PlanMaker> = { woodpecker: woodpeckerPlan }

/** Un oiseau de cette espèce avec sa vie ; null si le jardin n'a pas ce qu'il lui faut. */
const birdOf = (kind: BirdKind, places: Places, seed: PlanInput['seed']): LiveBird | null => {
  if (kind !== 'woodpecker') return createAnimated(kind, places, seed)
  const plan = PLANS[kind]({ places, scale: SPECIES[kind].length / WOODPECKER_MODEL, seed })
  return plan && createBird(kind, plan)
}

/**
 * Les oiseaux du jardin de `root` (`FLOCK` : deux moineaux, deux mésanges, un chardonneret, un pigeon ramier, un renard), chacun à son échelle et
 * avec sa vie (son plan, tiré de `seed`). Une espèce à qui le jardin n'offre pas ce qu'il lui faut (des branches, des troncs, le fil, la mangeoire, le toit de la cage) n'y est pas.
 * Leur groupe, nommé `garden` (ils sont dessinés avec le jardin) et marqué (jamais fondu avec le décor immobile), est à ajouter à `root` avant le rangement en couches.
 */
export const createFlock = (root: THREE.Object3D, seed = Math.floor(Math.random() * 1e9)): Flock => {
  const places = placesOf(root)
  const group = new THREE.Group()
  group.name = 'garden'
  group.userData.birds = true
  const birds: LiveBird[] = []
  FLOCK.forEach((kind, index) => {
    const bird = birdOf(kind, places, seed + index * SEED_STEP)
    if (!bird) return
    birds.push(bird)
    group.add(bird.group)
  })
  return {
    group,
    birds,
    update: (dt) => {
      for (const bird of birds) bird.update(dt)
    },
    show: (on) => {
      group.visible = on
    },
  }
}
