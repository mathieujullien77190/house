import * as THREE from 'three'
import { NOTE_SIZE, SPECIES, WOODPECKER_MODEL } from './constants'
import { buildBird, FEET } from './model'
import { createNotes } from './notes'
import { applyPose, CLING, FEET_CLING } from './pose'
import type { LiveBird, ModelKind, Plan } from './types'

/**
 * Un oiseau de cette espèce, à son échelle, qui suit ce plan : son modèle, posé à chaque image là où le plan le dit (ses pieds à la place voulue, dressé contre un
 * tronc s'il s'y agrippe), dans la pose voulue, et les notes de musique de son chant. Son groupe porte l'oiseau et ses notes, dans le repère de la scène.
 */
export const createBird = (kind: ModelKind, plan: Plan): LiveBird => {
  const { name, length } = SPECIES[kind]
  const scale = length / WOODPECKER_MODEL
  const model = buildBird(kind)
  const { bird } = model
  bird.name = name
  // Le cap d'abord, puis le redressement contre un tronc.
  bird.rotation.order = 'YZX'
  // (Marqués : la vue Matrix ne les redessine pas en traits, le moteur y cache les oiseaux.)
  bird.traverse((object) => {
    object.userData.bird = true
  })
  bird.scale.setScalar(scale)
  const group = new THREE.Group()
  group.add(bird)
  // Les notes montent droit, quel que soit son cap : elles sont dans le repère de la scène.
  const notes = createNotes(group)
  const beak = new THREE.Vector3()
  const feet = new THREE.Vector3()
  let time = 0
  const update = (dt: number): void => {
    time += dt
    const { at, heading, pose } = plan.at(time)
    bird.rotation.set(0, heading, CLING.pitch * pose.cling)
    // Les pieds à `at` : le modèle a ses pieds en `FEET` (en `FEET_CLING` agrippé à un tronc, les pattes repliées vers l'avant).
    bird.position.copy(at).sub(feet.copy(FEET).lerp(FEET_CLING, pose.cling).multiplyScalar(scale).applyEuler(bird.rotation))
    applyPose(model, { ...pose, grip: pose.grip / scale })
    if (pose.sing > 0) {
      group.updateMatrixWorld(true)
      group.worldToLocal(model.head.localToWorld(beak.copy(model.tip)))
    }
    notes(pose.sing, beak, heading, Math.max(NOTE_SIZE.least, scale * NOTE_SIZE.perScale))
  }
  update(0)
  return { kind, group, position: bird.position, update }
}
