import * as THREE from 'three'
import { FEET, HIP, HIP_Y, LEG } from './model'
import type { BirdModel, Pose } from './types'

/** La marche : secondes par cycle (deux pas), foulée, part du cycle où un pied est posé, levée du pied, balancement. */
const WALK = { time: 0.7, stride: 0.44, duty: 0.5, lift: 0.13, bob: 0.04, sway: 0.05 }
/** Secondes par phrase du chant, par série de coups de bec, par clignement. */
export const SONG = 3.2
export const PECK_TIME = 2.6
const BLINK = 3.2
/** Battements d'ailes en vol (radians par seconde). */
const FLAP = 24
/** En l'air : le corps couché, la tête relevée pour regarder devant. */
const GLIDE = { lean: 0.5, head: 0.3 }
/** Jusqu'où basculer pour atteindre le sol du bec. */
const PECK = { lean: 0.75, pitch: 0.9 }
/** Agrippé à un tronc : l'oiseau est dressé (tangage), les pattes repliées vers l'avant. */
export const CLING = { pitch: -1.2, legs: 0.8 }
/** Où sont les pieds d'un oiseau agrippé à un tronc, les pattes repliées vers l'avant (repère de l'oiseau). */
export const FEET_CLING = new THREE.Vector3(FEET.x - (HIP_Y - FEET.y) * Math.sin(CLING.legs), HIP_Y - (HIP_Y - FEET.y) * Math.cos(CLING.legs), 0)
/** Les doigts ne se referment pas plus que cela autour d'un perchoir très fin (le rebord de la mangeoire). */
const MAX_WRAP = 1.1

/** Une pose au repos. */
export const restPose = (): Pose => ({
  walk: 0,
  head: 0,
  tail: 0,
  tilt: 0,
  peck: 0,
  sing: 0,
  wings: 0,
  blink: 0,
  crouch: 0,
  tuck: 0,
  flap: 0,
  glide: 0,
  bank: 0,
  sleep: 0,
  peek: 0,
  grip: 0,
  cling: 0,
  knock: 0,
  t: 0,
})

/** La pose d'un oiseau éveillé à l'instant `t` de son plan, au repos : seuls tournent son clignement et l'horloge de ses ailes. */
export const poseAt = (t: number): Pose => ({ ...restPose(), blink: t + 1e-6, t })

/** Met l'oiseau dans cette pose (ses articulations seulement : sa place et son cap sont posés à part). */
export const applyPose = (model: BirdModel, pose: Pose): void => {
  const { body, legs, wings, tail, upper, jaw } = model
  const ease = THREE.MathUtils.smoothstep
  const walking = pose.walk > 0
  const cycle = walking ? pose.walk / WALK.time : 0
  const phase = cycle * 2 * Math.PI
  let bob: number
  if (!walking) {
    for (const leg of legs) {
      leg.hip.rotation.z = 0.7 * pose.tuck - CLING.legs * pose.cling
      leg.foot.rotation.z = 0.5 * pose.tuck + CLING.legs * pose.cling
      leg.hip.position.y = leg.y
    }
    bob = -0.1 * pose.crouch
  } else {
    // Chaque pied est posé la moitié du cycle et glisse en arrière à la vitesse du sol, puis se lève et repart vers l'avant.
    bob = WALK.bob * Math.abs(Math.sin(phase))
    legs.forEach((leg, index) => {
      const f = (cycle + index * 0.5) % 1
      let dx: number
      let lift = 0
      if (f < WALK.duty) dx = WALK.stride * (f / WALK.duty - 0.5)
      else {
        const u = (f - WALK.duty) / (1 - WALK.duty)
        dx = (WALK.stride / 2) * Math.cos(Math.PI * u)
        lift = WALK.lift * Math.sin(Math.PI * u)
      }
      const swing = Math.asin(dx / LEG)
      leg.hip.rotation.z = swing
      leg.foot.rotation.z = -swing
      leg.hip.position.y = leg.y + LEG * (1 - Math.cos(swing)) + lift
    })
  }
  // Picorer : basculer et plier le cou jusqu'au sol, trois coups de bec rapides, se relever.
  const tp = pose.peck % PECK_TIME
  const down = pose.peck ? ease(tp, 0, 0.3) * (1 - ease(tp, 1.45, 1.8)) : 0
  const peck = down * (tp > 0.3 && tp < 1.45 ? 1 - 0.22 * Math.abs(Math.sin((Math.PI * (tp - 0.3)) / 0.383)) : 1)
  const lean =
    (walking ? 0.025 * Math.sin(2 * phase) : 0) + PECK.lean * peck + GLIDE.lean * pose.flap * (0.5 + 0.5 * pose.glide) * (1 - pose.cling) + pose.cling * (-0.1 + 0.4 * pose.knock)
  body.rotation.z = lean
  // Se pencher : d'un côté, tenir, de l'autre, tenir (autour des hanches : les pieds ne bougent pas).
  const roll = (walking ? WALK.sway * Math.sin(phase) : 0) + 0.34 * Math.tanh(2.5 * Math.sin(pose.tilt * 1.7)) + pose.bank
  body.rotation.x = roll
  body.position.x = HIP.x - (HIP.x * Math.cos(lean) - HIP.y * Math.sin(lean))
  body.position.y = HIP.y - (HIP.x * Math.sin(lean) + HIP.y * Math.cos(lean)) + bob + HIP.y * (1 - Math.cos(roll))
  body.position.z = -HIP.y * Math.sin(roll)

  // Les doigts : à plat au sol, fermés autour du perchoir (de rayon `grip`), mollement recourbés en l'air.
  const loose = 0.55 * pose.tuck
  for (const leg of legs) {
    for (const toe of leg.toes) {
      const wrap = pose.grip ? Math.min(MAX_WRAP, (toe.len * toe.across) / (2 * pose.grip)) * (1 - pose.tuck) : 0
      toe.p1.rotation.z = -(wrap + loose)
      toe.p2.rotation.z = -(2 * wrap + loose)
    }
  }

  // Les ailes : une bouffée de battements toutes les 3 s quand il les secoue ; en vol, de pleins battements, ou étendues et immobiles en planant.
  const u = pose.wings ? (pose.wings % 3) / 1.3 : -1
  const burst = u > 0 && u < 1 ? Math.sin(Math.PI * u) : 0
  let flap = 0.04 + 0.03 * Math.sin(2 * phase) + burst * (0.75 + 0.55 * Math.sin(pose.wings * 30))
  if (pose.flap) flap = THREE.MathUtils.lerp(flap, THREE.MathUtils.lerp(0.85 + 0.8 * Math.sin(pose.t * FLAP), 1.42, pose.glide), pose.flap)
  for (const wing of wings) wing.rotation.x = -(wing.userData.side as number) * flap

  // Chanter : la tête levée, le bec qui s'ouvre et se ferme en trille, 2,5 s sur 3,2.
  const ts = pose.sing % SONG
  const sing = pose.sing ? ease(ts, 0, 0.3) * (1 - ease(ts, 2.5, 2.8)) : 0
  const open = sing * (0.3 + 0.7 * Math.abs(Math.sin(pose.sing * 8)))
  upper.rotation.z = -0.2 * open
  jaw.rotation.z = 0.55 * open
  // La tête regarde à gauche, tient, à droite, tient.
  model.turnHead(
    0.65 * Math.tanh(2.5 * Math.sin(pose.head * 1.1)) * (1 - down),
    PECK.pitch * peck - GLIDE.head * pose.flap * (0.4 + 0.5 * pose.glide) - 0.32 * sing + pose.cling * (0.05 + 0.6 * pose.knock),
  )

  // La queue remue.
  tail.rotation.y = 0.28 * Math.sin(pose.tail * 7)
  // (Contre un tronc, la queue s'y appuie.)
  tail.rotation.z = 0.07 * Math.sin(2 * phase + 1) - 0.8 * pose.cling

  // Un clignement toutes les 3,2 s ; endormi, l'œil est fermé (ou entrouvert un instant).
  const blink = (pose.blink % BLINK) / 0.2
  model.setEye(pose.sleep > 0.5 ? pose.peek : pose.blink && blink < 1 ? Math.abs(Math.cos(Math.PI * blink)) : 1)
}
