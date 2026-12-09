import * as THREE from 'three'
import { SPECIES } from '@/components/House3D/garden/birds/constants'
import type { LiveBird, Places } from '@/components/House3D/garden/birds/types'
import { seeded } from '@/components/House3D/primitives'
import { foxPlan } from './fox'
import { goldfinchPlan } from './goldfinch'
import { buildAnimated } from '@house/objects/birds/model'
import { pigeonPlan } from './pigeon'
import type { AnimatedPlan } from './script'
import { sparrowPlan } from './sparrow'
import { spotsOf, type Held } from './spots'
import type { AnimatedKind, Planner } from './types'
import { visitorPlan } from './visitor'

/** La vie de chaque oiseau animé. */
const PLANS: Record<AnimatedKind, Planner> = {
  sparrow: sparrowPlan,
  greatTit: visitorPlan('greatTit'),
  crestedTit: visitorPlan('crestedTit'),
  goldfinch: goldfinchPlan,
  pigeon: pigeonPlan,
  fox: foxPlan,
}

/** Un oiseau à son échelle, qui suit ce plan : son modèle animé, posé à chaque image là où le plan le dit, dans la pose voulue. */
const follow = (kind: AnimatedKind, plan: AnimatedPlan): LiveBird => {
  const { name, length } = SPECIES[kind]
  const { bird, length: modelLength, apply } = buildAnimated(kind)
  bird.name = name
  // (Marqués : la vue Matrix ne les redessine pas en traits, le moteur y cache les oiseaux.)
  bird.traverse((object) => {
    object.userData.bird = true
  })
  bird.scale.setScalar(length / modelLength)
  const group = new THREE.Group()
  group.add(bird)
  let time = 0
  const update = (dt: number): void => {
    time += dt
    const { at, heading, pose } = plan.at(time)
    bird.position.copy(at)
    // Le cap des oiseaux est celui d'un modèle qui regarde vers −x ; ceux-ci regardent vers +z.
    bird.rotation.y = heading - Math.PI / 2
    apply(pose)
  }
  update(0)
  return { kind, group, position: bird.position, update }
}

/** Un oiseau animé dans ce jardin, sa vie tirée de `seed` ; null si le jardin n'a pas ce qu'il lui faut. */
export const createAnimated = (kind: AnimatedKind, places: Places, seed: number, held?: Held): LiveBird | null => {
  const draw = seeded(seed)
  const spots = spotsOf(places, draw, held)
  const plan = spots && PLANS[kind](spots, draw)
  return plan && follow(kind, plan)
}
