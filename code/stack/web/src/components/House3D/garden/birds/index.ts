import * as THREE from 'three'
import { createAnimated } from './animated/bird'
import type { Held } from './animated/spots'
import { FLOCK, SEED_STEP } from './constants'
import { placesOf } from './places'
import type { Flock, LiveBird } from './types'

export type { Flock, LiveBird } from './types'

/**
 * Les oiseaux du jardin de `root` (`FLOCK` : deux moineaux, deux mésanges, un chardonneret, un pigeon ramier, un renard), chacun à son échelle et
 * avec sa vie (son plan, tiré de `seed`). Une espèce à qui le jardin n'offre pas ce qu'il lui faut (des branches, le fil, la mangeoire, le toit de la cage) n'y est pas.
 * Leur groupe, nommé `garden` (ils sont dessinés avec le jardin) et marqué (jamais fondu avec le décor immobile), est à ajouter à `root` avant le rangement en couches.
 */
export const createFlock = (root: THREE.Object3D, seed = Math.floor(Math.random() * 1e9)): Flock => {
  const places = placesOf(root)
  const group = new THREE.Group()
  group.name = 'garden'
  group.userData.birds = true
  const birds: LiveBird[] = []
  // Les places du fil prises, partagées : les oiseaux s'y tiennent à distance.
  const held: Held = []
  FLOCK.forEach((kind, index) => {
    const bird = createAnimated(kind, places, seed + index * SEED_STEP, held)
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
