import * as THREE from 'three'
import { seeded } from '@/components/House3D/primitives'
import { arcOf, flyAt } from '@/components/House3D/garden/birds/flight'
import { poseAt } from '@/components/House3D/garden/birds/pose'
import { createSchedule, nap } from '@/components/House3D/garden/birds/steps'
import type { Arc, Moment, PlanMaker } from '@/components/House3D/garden/birds/types'

/** Où le pic est agrippé : sur quel tronc, à quelle hauteur (`k` de 0 à 1 le long), de quel côté (`phi`, autour du tronc). */
interface Spot {
  trunk: number
  k: number
  phi: number
}

type Body = { dur: number } & (
  | ({ type: 'fly'; h0: number; h1: number; grip0: number; grip1: number } & Arc)
  | ({ type: 'climb'; dphi: number; dk: number; hops: number } & Spot)
  | ({ type: 'hammer' | 'drum' | 'look' | 'wait' | 'rest' } & Spot)
)

/** Le long d'un tronc, le pic se tient entre ces deux parts de sa hauteur ; secondes par petit saut quand il grimpe. */
const CLIMB = { low: 0.2, high: 0.88, hop: 0.3 }

/**
 * Le plan d'un pic épeiche : il ne va que de tronc en tronc. Agrippé, il martèle (quatre coups lents et forts, une pause), tambourine (des rafales de coups
 * très rapides), tourne autour du tronc par petits sauts en montant ou en descendant, regarde autour de lui, ne fait rien, ou dort. `seed` fixe le hasard.
 * Null s'il n'y a pas de tronc.
 */
export const woodpeckerPlan: PlanMaker = ({ places: { trunks }, seed }) => {
  if (trunks.length === 0) return null
  const draw = seeded(seed)
  const schedule = createSchedule<Body>()
  const { add } = schedule
  const middle = (spot: Spot): { c: THREE.Vector3; r: number } => {
    const trunk = trunks[spot.trunk]
    return { c: trunk.a.clone().lerp(trunk.b, spot.k), r: 0.93 * THREE.MathUtils.lerp(trunk.ra, trunk.rb, spot.k) }
  }
  // Les pieds contre l'écorce, le ventre au tronc.
  const site = (spot: Spot): { at: THREE.Vector3; heading: number; grip: number } => {
    const { c, r } = middle(spot)
    return { at: c.add(new THREE.Vector3(Math.cos(spot.phi) * r, 0, Math.sin(spot.phi) * r)), heading: -spot.phi, grip: r }
  }
  let where: Spot = { trunk: Math.floor(draw() * trunks.length), k: CLIMB.low + draw() * (CLIMB.high - CLIMB.low), phi: draw() * 2 * Math.PI }
  // Vers un autre tronc (le même s'il n'y en a qu'un) : il s'y pose du côté d'où il arrive.
  const flyOn = (): void => {
    let trunk = Math.floor(draw() * trunks.length)
    while (trunks.length > 1 && trunk === where.trunk) trunk = Math.floor(draw() * trunks.length)
    const from = site(where)
    const k = CLIMB.low + draw() * (CLIMB.high - CLIMB.low)
    const { c } = middle({ trunk, k, phi: 0 })
    const to: Spot = { trunk, k, phi: Math.atan2(from.at.z - c.z, from.at.x - c.x) + (draw() - 0.5) * 1.6 }
    const landing = site(to)
    add({ type: 'fly', ...arcOf(from.at, landing.at, draw), h0: from.heading, h1: landing.heading, grip0: from.grip, grip1: landing.grip })
    where = to
  }
  const tap = (): void => {
    if (draw() < 0.55) add({ type: 'hammer', dur: 1.7 * (1 + Math.floor(draw() * 2)), ...where })
    else add({ type: 'drum', dur: 3.2, ...where })
  }
  // Il fait le tour du tronc par petits sauts, en montant ou en descendant un peu.
  const climb = (): void => {
    const dphi = (draw() < 0.5 ? 1 : -1) * (1.2 + draw() * 2.2)
    const k = THREE.MathUtils.clamp(where.k + (draw() - 0.4) * 0.5, CLIMB.low, CLIMB.high)
    const hops = Math.ceil(Math.abs(dphi) / 0.4)
    add({ type: 'climb', dphi, dk: k - where.k, hops, dur: hops * CLIMB.hop, ...where })
    where = { ...where, k, phi: where.phi + dphi }
  }
  // La suite : sur un tronc, il tape, tourne autour, tape encore… parfois un regard ou une pause ; puis un somme de temps en temps, et un autre tronc.
  const extend = (): void => {
    tap()
    for (let count = 1 + Math.floor(draw() * 3); count > 0; count -= 1) {
      if (draw() < 0.3) add(draw() < 0.6 ? { type: 'look', dur: 2.856, ...where } : { type: 'wait', dur: 1 + draw() * 3, ...where })
      climb()
      tap()
    }
    const k = draw()
    if (k < 0.25) add({ type: 'rest', dur: 7 + draw() * 4, ...where })
    else if (k < 0.5) add({ type: 'wait', dur: 2 + draw() * 4, ...where })
    flyOn()
  }

  const ease = THREE.MathUtils.smoothstep
  const at = (t: number): Moment => {
    const step = schedule.at(t, extend)
    const lt = t - step.start
    const f = lt / step.dur
    const pose = poseAt(t)
    if (step.type === 'fly') {
      pose.grip = f < 0.5 ? step.grip0 : step.grip1
      // Il quitte le tronc en se redressant, et s'y recolle à l'arrivée.
      pose.cling = f < 0.5 ? 1 - ease(f, 0.03, 0.12) : ease(f, 0.86, 0.98)
      return { ...flyAt(step, f, pose), pose }
    }
    const spot: Spot = { trunk: step.trunk, k: step.k, phi: step.phi }
    pose.cling = 1
    if (step.type === 'climb') {
      const hop = Math.min(step.hops - 1, Math.floor(lt / CLIMB.hop))
      const h = lt / CLIMB.hop - hop
      const share = (hop + ease(h, 0.1, 0.6)) / step.hops
      spot.k += step.dk * share
      spot.phi += step.dphi * share
      pose.crouch = 0.6 * Math.sin(Math.PI * THREE.MathUtils.clamp(h / 0.7, 0, 1))
    } else if (step.type === 'hammer') {
      // Marteler : quatre coups lents et forts, une pause.
      const beat = lt % 1.7
      pose.knock = beat < 1.143 ? Math.abs(Math.sin(Math.PI * 3.5 * beat)) : 0
    } else if (step.type === 'drum') {
      // Tambouriner : le bec tenu près du bois, des rafales de coups très rapides.
      const beat = lt % 1.6
      pose.knock = ease(beat, 0, 0.15) * (1 - ease(beat, 0.95, 1.1)) * (0.78 + 0.22 * Math.sin(2 * Math.PI * 15 * beat))
    } else if (step.type === 'look') pose.head = lt + 1e-6
    else if (step.type === 'rest') {
      // Le somme : tassé contre le tronc, les yeux fermés ; à mi-chemin, un œil s'ouvre et se referme.
      nap(pose, lt, step.dur, 1)
    }
    const here = site(spot)
    pose.grip = here.grip
    return { at: here.at, heading: here.heading, pose }
  }
  return { at }
}
