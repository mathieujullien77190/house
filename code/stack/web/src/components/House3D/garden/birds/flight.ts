import * as THREE from 'three'
import { indoors } from '@/components/House3D/layers'
import type { Arc, Pose } from './types'

/** Vitesse de vol (m/s) et hauteur de survol de la maison (m). */
const FLIGHT = { speed: 3.2, over: 3.4 }

/** Tourne de `from` vers `to` par le plus court, de la part `k` (0 à 1). */
export const turnTo = (from: number, to: number, k: number): number => from + (((((to - from + Math.PI) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) - Math.PI) * k

/** Le cap d'un oiseau qui regarde dans cette direction (à plat) : le modèle regarde vers −x. */
export const headingTo = (x: number, z: number): number => Math.atan2(z, -x)

/** Un vol entre deux points : une courbe qui monte, s'écarte un peu de côté, et passe au-dessus de la maison si elle est sur le chemin. `draw` : le hasard (deux tirages). */
export const arcOf = (from: THREE.Vector3, to: THREE.Vector3, draw: () => number): Arc => {
  const span = to.clone().sub(from)
  const flat = Math.hypot(span.x, span.z)
  const dir = draw() < 0.5 ? 1 : -1
  const bow = dir * flat * (0.08 + draw() * 0.12)
  const side = flat > 1e-6 ? new THREE.Vector3(-span.z / flat, 0, span.x / flat) : new THREE.Vector3(1, 0, 0)
  let lift = Math.max(0.25, 0.1 * flat)
  for (let index = 1; index < 10; index += 1) {
    const point = from.clone().lerp(to, index / 10)
    if (indoors(point.x, point.z)) lift = Math.max(lift, (FLIGHT.over - point.y) / Math.sin((Math.PI * index) / 10))
  }
  const path = (s: number): THREE.Vector3 => {
    const k = Math.sin(Math.PI * s)
    return from
      .clone()
      .lerp(to, s)
      .addScaledVector(side, bow * k)
      .add(new THREE.Vector3(0, lift * k, 0))
  }
  let length = 0
  for (let index = 0; index < 24; index += 1) length += path(index / 24).distanceTo(path((index + 1) / 24))
  return { path, dur: Math.max(0.9, length / FLIGHT.speed), glide: flat > 7, dir }
}

/**
 * Où est l'oiseau à la part `f` (0 à 1) de ce vol, et son cap (il quitte `h0`, suit sa route, prend `h1` à l'arrivée) ; sa pose est complétée : accroupi au départ et
 * à l'arrivée, ailes qui battent et pattes repliées, et sur un long vol il plane un moment en virant.
 */
export const flyAt = (arc: Arc & { h0: number; h1: number }, f: number, pose: Pose): { at: THREE.Vector3; heading: number } => {
  const ease = THREE.MathUtils.smoothstep
  const s = ease(f, 0.04, 0.96)
  const ahead = arc.path(Math.min(1, s + 0.01)).sub(arc.path(Math.max(0, s - 0.01)))
  const way = headingTo(ahead.x, ahead.z)
  pose.crouch = Math.max(0, 1 - Math.abs(f - 0.03) / 0.03, 1 - Math.abs(f - 0.98) / 0.02)
  pose.flap = ease(f, 0.04, 0.1) * (1 - ease(f, 0.93, 0.98))
  pose.tuck = pose.flap
  if (arc.glide) {
    pose.glide = ease(f, 0.3, 0.38) * (1 - ease(f, 0.72, 0.8))
    pose.bank = -arc.dir * 0.3 * Math.sin(Math.PI * f)
  }
  return { at: arc.path(s), heading: f < 0.5 ? turnTo(arc.h0, way, ease(f, 0.02, 0.12)) : turnTo(way, arc.h1, ease(f, 0.9, 0.99)) }
}
