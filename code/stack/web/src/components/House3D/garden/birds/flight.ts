import * as THREE from 'three'
import { indoors } from '@/components/House3D/layers'
import type { Arc } from './types'

/** Vitesse de vol (m/s) et hauteur de survol de la maison (m). */
const FLIGHT = { speed: 3.2, over: 3.4 }

/**
 * Un vol par à-coups d'un petit oiseau : `least` à `least + more - 1` paliers ; en descente, chaque coup d'aile le remonte de `rise` m au plus (part de la hauteur :
 * `share`) et `glide` est la part d'un palier où il plane ; en montée, chaque courte glissade le laisse retomber d'autant et il plane la part `coast` ; `bow` : la flèche de l'arc de cercle (part de la distance à plat, plus un tirage) ; `beat` : la durée minimale d'un palier (s).
 */
const SWOOP = { least: 2, more: 2, rise: 0.18, share: 0.15, glide: 0.65, coast: 0.35, bow: 0.22, moreBow: 0.14, beat: 0.65 }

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

/** À plat, l'arc de cercle de `from` à `to` de flèche `sag` (m ; son signe dit de quel côté), à la part `s` du chemin (la hauteur reste celle de `from`). */
const circleOf = (from: THREE.Vector3, to: THREE.Vector3, sag: number): ((s: number) => THREE.Vector3) => {
  const flat = Math.hypot(to.x - from.x, to.z - from.z)
  const along = new THREE.Vector3((to.x - from.x) / flat, 0, (to.z - from.z) / flat)
  const side = new THREE.Vector3(-along.z, 0, along.x)
  const bulge = Math.abs(sag)
  // La corde `flat` et la flèche : le rayon et le demi-angle de l'arc.
  const radius = (flat ** 2 / 4 + bulge ** 2) / (2 * bulge)
  const half = Math.asin(flat / 2 / radius)
  return (s) => {
    const angle = half * (2 * s - 1)
    return from
      .clone()
      .addScaledVector(along, flat / 2 + radius * Math.sin(angle))
      .addScaledVector(side, Math.sign(sag) * (radius * Math.cos(angle) - (radius - bulge)))
  }
}

/** La longueur de ce chemin (m) ; null s'il passe par la maison. */
const clearLength = (path: (s: number) => THREE.Vector3): number | null => {
  let length = 0
  for (let index = 0; index < 24; index += 1) {
    const point = path((index + 0.5) / 24)
    if (indoors(point.x, point.z)) return null
    length += path(index / 24).distanceTo(path((index + 1) / 24))
  }
  return length
}

/** La grande descente (le pigeon) : la flèche de son arc (part de la distance à plat), les parts du chemin où il commence et cesse de planer, sa durée minimale (s). */
const SWEEP = { bow: 0.3, moreBow: 0.12, glide: [0.28, 0.72], dur: 2.6 }

/**
 * La descente d'un gros oiseau : un arc de cercle ; quelques coups d'aile au départ, un long plané, et de nouveau des coups d'aile pour se poser. Si l'arc passe
 * par la maison, le vol ordinaire. `draw` : le hasard (deux tirages au moins).
 */
export const sweepOf = (from: THREE.Vector3, to: THREE.Vector3, draw: () => number): Arc => {
  const dir = draw() < 0.5 ? 1 : -1
  const flat = Math.hypot(to.x - from.x, to.z - from.z)
  const sag = flat * (SWEEP.bow + draw() * SWEEP.moreBow)
  if (flat < 1e-6) return arcOf(from, to, draw)
  const round = circleOf(from, to, dir * sag)
  const path = (s: number): THREE.Vector3 => round(s).setY(THREE.MathUtils.lerp(from.y, to.y, THREE.MathUtils.smoothstep(s, 0, 1)))
  const length = clearLength(path)
  if (length === null) return arcOf(from, to, draw)
  const [start, end] = SWEEP.glide
  const gliding = (s: number): number => THREE.MathUtils.smoothstep(s, start - 0.06, start + 0.06) * (1 - THREE.MathUtils.smoothstep(s, end - 0.06, end + 0.06))
  return { path, dur: Math.max(SWEEP.dur, length / FLIGHT.speed), glide: true, dir, gliding }
}

/**
 * Un vol qui monte ou descend, pour un petit oiseau : à plat un arc de cercle, en hauteur des paliers. En descendant, il plane, un coup d'aile le remonte un peu, et
 * ainsi de suite ; en montant, un coup d'aile le fait monter, il plane un instant, et recommence. Si l'arc passe par la maison, le vol ordinaire (`arcOf`). `draw` : le hasard (trois tirages au moins).
 */
export const swoopOf = (from: THREE.Vector3, to: THREE.Vector3, draw: () => number, stages?: number): Arc => {
  const drawn = SWOOP.least + Math.floor(draw() * SWOOP.more)
  const flaps = stages ?? drawn
  const dir = draw() < 0.5 ? 1 : -1
  const flat = Math.hypot(to.x - from.x, to.z - from.z)
  const sag = flat * (SWOOP.bow + draw() * SWOOP.moreBow)
  if (flat < 1e-6) return arcOf(from, to, draw)
  const round = circleOf(from, to, dir * sag)
  const climbs = to.y > from.y
  const high = Math.abs(from.y - to.y)
  // Le petit mouvement contraire de chaque palier, et le grand, qui avance vers l'arrivée.
  const back = Math.min(SWOOP.rise, high * SWOOP.share)
  const ahead = (high + flaps * back) / (flaps + 1)
  const main = climbs ? 1 - SWOOP.coast : SWOOP.glide
  // Les paliers : `flaps` fois « le grand mouvement puis le petit », et un dernier grand mouvement jusqu'à l'arrivée.
  const stage = (s: number): { index: number; u: number } => {
    const x = THREE.MathUtils.clamp(s, 0, 1) * (flaps + main)
    const index = Math.min(flaps, Math.floor(x))
    return { index, u: x - index }
  }
  const height = (s: number): number => {
    const { index, u } = stage(s)
    const done = index * (ahead - back)
    const gone = u <= main ? done + ahead * THREE.MathUtils.smoothstep(u / main, 0, 1) : done + ahead - back * THREE.MathUtils.smoothstep((u - main) / (1 - main), 0, 1)
    return from.y + (climbs ? gone : -gone)
  }
  const path = (s: number): THREE.Vector3 => round(s).setY(height(s))
  const length = clearLength(path)
  if (length === null) return arcOf(from, to, draw)
  // En descendant, il plane pendant le grand mouvement et bat des ailes pour remonter (fondus sur les bords) ; en montant, il bat des ailes tout du long.
  const gliding = (s: number): number => {
    if (climbs) return 0
    const { u } = stage(s)
    return THREE.MathUtils.smoothstep(u, 0, 0.1) * (1 - THREE.MathUtils.smoothstep(u, main - 0.1, main))
  }
  return { path, dur: Math.max((flaps + main) * SWOOP.beat, length / FLIGHT.speed), glide: true, dir, gliding }
}

/** La part du chemin faite à la part `f` du temps d'un vol : il part et arrive en douceur. */
export const flightShare = (f: number): number => THREE.MathUtils.smoothstep(f, 0.04, 0.96)

/** Où est l'oiseau à la part `f` (0 à 1) de ce vol, et son cap : il quitte `h0`, suit sa route, prend `h1` à l'arrivée. */
export const flyAt = (arc: Arc & { h0: number; h1: number }, f: number): { at: THREE.Vector3; heading: number } => {
  const ease = THREE.MathUtils.smoothstep
  const s = flightShare(f)
  const ahead = arc.path(Math.min(1, s + 0.01)).sub(arc.path(Math.max(0, s - 0.01)))
  const way = headingTo(ahead.x, ahead.z)
  return { at: arc.path(s), heading: f < 0.5 ? turnTo(arc.h0, way, ease(f, 0.02, 0.12)) : turnTo(way, arc.h1, ease(f, 0.9, 0.99)) }
}
