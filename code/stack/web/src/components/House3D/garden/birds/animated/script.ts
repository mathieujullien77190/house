import * as THREE from 'three'
import { arcOf, flyAt, headingTo, turnTo } from '@/components/House3D/garden/birds/flight'
import { restPose } from '@/components/House3D/garden/birds/pose'
import { createSchedule } from '@/components/House3D/garden/birds/steps'
import type { Arc } from '@/components/House3D/garden/birds/types'
import { clipLength } from './model'
import type { Site } from './spots'
import type { AnimatedKind, AnimatedPose, ClipName, Frame, Posture } from './types'

/** Où est un oiseau à un instant : ses pieds, son cap (celui des oiseaux : `headingTo`), sa pose. */
export interface AnimatedMoment {
  at: THREE.Vector3
  heading: number
  pose: AnimatedPose
}

export interface AnimatedPlan {
  at: (t: number) => AnimatedMoment
}

/** La manière d'un oiseau : en vol, le facteur sur la durée, le décollage (s, 0 : il n'en a pas) et l'atterrissage (s) ; la marche (m/s). */
export interface Manner {
  slow: number
  takeoff: number
  land: number
  walk: number
  /** La hauteur de ce sur quoi il marche, à cette profondeur (z), quand ce n'est pas tout droit d'un point à l'autre. */
  floor?: (z: number) => number
}

type Body = { dur: number; before: Frame } & (
  | { type: 'stay'; site: Site; clip: ClipName; speed: number; rest: boolean; loop: Span | null; posture: Posture | null }
  | { type: 'turn'; site: Site; h1: number }
  | { type: 'hop'; from: THREE.Vector3; to: THREE.Vector3; h0: number; h1: number; high: number }
  | { type: 'walk'; from: THREE.Vector3; to: THREE.Vector3; h0: number; h1: number }
  | { type: 'stroll'; path: THREE.Curve<THREE.Vector3> }
  | { type: 'pivot'; site: Site; h1: number }
  | ({ type: 'fly'; h0: number; h1: number } & Arc)
)

/** Un morceau d'une animation (de, à, en secondes), joué en boucle. */
export type Span = [number, number]

/** Un demi-tour sur place : sa durée (s) et le petit saut qui l'accompagne (m). */
const TURN = { dur: 0.45, high: 0.012 }
/** Le fondu d'une animation à la suivante (s). */
const FADE = 0.25
/** Le saut : sa durée et le temps pour se ramasser avant (s) ; la marche : le temps pour se tourner (s). */
const HOP = { dur: 0.3, wait: 0.12, turn: 0.45 }
/** En vol : les parts où il plane. */
const GLIDE = [0.34, 0.68]

/** Le déroulé de la vie d'un oiseau animé, parti de `start` : on y met bout à bout ce qu'il fait, `at` dit où il en est. */
export const createScript = (kind: AnimatedKind, manner: Manner, start: Site, draw: () => number) => {
  const schedule = createSchedule<Body>()
  let where = start
  // La dernière image de l'étape d'avant : le point de départ du fondu.
  let before: Frame = { clip: 'idle', t: 0 }

  const stay = (clip: ClipName, dur: number, speed = 1, rest = false): void => {
    schedule.add({ type: 'stay', site: where, clip, speed, rest, loop: null, posture: null, dur, before })
    before = { clip, t: dur * speed }
  }
  /** Un ou plusieurs passages entiers d'une animation. */
  const play = (clip: ClipName, times = 1): void => stay(clip, clipLength(kind, clip) * times)
  /** `times` fois le même morceau d'une animation (des coups de bec). */
  const repeat = (clip: ClipName, span: Span, times: number, speed = 1): void => {
    schedule.add({ type: 'stay', site: where, clip, speed, rest: false, loop: span, posture: null, dur: ((span[1] - span[0]) * times) / speed, before })
    before = { clip, t: span[1] }
  }
  /** Une posture (assis, couché) prise, gardée `dur` secondes et quittée, sur l'animation au repos presque arrêtée. */
  const settle = (posture: Posture, dur: number): void => {
    schedule.add({ type: 'stay', site: where, clip: 'idle', speed: 0.05, rest: false, loop: null, posture, dur, before })
    before = { clip: 'idle', t: dur * 0.05 }
  }
  /** Une rotation sur place, d'un petit saut, jusqu'au cap `heading`. */
  const turn = (heading: number): void => {
    schedule.add({ type: 'turn', site: where, h1: heading, dur: TURN.dur, before })
    where = { at: where.at, heading }
  }
  /** Un saut jusqu'à `to` ; le cap à l'arrivée : celui du saut, ou celui de l'endroit (`face`). */
  const hop = (to: THREE.Vector3, high: number, face?: number): void => {
    const heading = face ?? headingTo(to.x - where.at.x, to.z - where.at.z)
    schedule.add({ type: 'hop', from: where.at, to, h0: where.heading, h1: heading, high, dur: HOP.wait + HOP.dur, before })
    where = { at: to, heading }
    before = { clip: 'walk', t: 0 }
  }
  /** Quelques pas jusqu'à `to`. */
  const walk = (to: THREE.Vector3): void => {
    const heading = headingTo(to.x - where.at.x, to.z - where.at.z)
    const dur = HOP.turn + where.at.distanceTo(to) / manner.walk
    schedule.add({ type: 'walk', from: where.at, to, h0: where.heading, h1: heading, dur, before })
    where = { at: to, heading }
    before = { clip: 'walk', t: dur }
  }
  /** Une marche d'une traite le long d'un chemin (il part déjà dans son axe) : son cap le suit, dans les virages aussi. */
  const stroll = (path: THREE.Curve<THREE.Vector3>): void => {
    const dur = path.getLength() / manner.walk
    schedule.add({ type: 'stroll', path, dur, before })
    const way = path.getTangentAt(1)
    where = { at: path.getPointAt(1), heading: headingTo(way.x, way.z) }
    before = { clip: 'walk', t: dur }
  }
  /** Un demi-tour posé, sur place et sans saut, le temps de son animation (`turn`). */
  const pivot = (heading: number): void => {
    const dur = clipLength(kind, 'turn')
    schedule.add({ type: 'pivot', site: where, h1: heading, dur, before })
    where = { at: where.at, heading }
    before = { clip: 'turn', t: dur }
  }
  const fly = (to: Site): void => {
    const arc = arcOf(where.at, to.at, draw)
    const dur = Math.max(arc.dur * manner.slow, manner.takeoff + 0.4) + manner.land
    schedule.add({ type: 'fly', ...arc, dur, h0: where.heading, h1: to.heading, before })
    where = to
    before = { clip: 'land', t: clipLength(kind, 'land') }
  }

  const ease = THREE.MathUtils.smoothstep
  const moment = (step: Body & { start: number }, t: number): AnimatedMoment => {
    const lt = t - step.start
    const faded = (clip: ClipName, time: number, fade = FADE, settled = 0): AnimatedPose => ({ from: step.before, to: { clip, t: time }, mix: ease(lt, 0, fade), rest: settled })
    if (step.type === 'stay') {
      const settled = step.rest ? ease(lt, 0, 1.2) * (1 - ease(lt, step.dur - 0.8, step.dur)) : 0
      const { loop } = step
      const time = loop ? loop[0] + ((lt * step.speed) % (loop[1] - loop[0])) : lt * step.speed
      const pose = faded(step.clip, time, FADE, settled)
      if (step.posture) pose.posture = { kind: step.posture, share: ease(lt, 0, 0.9) * (1 - ease(lt, step.dur - 0.9, step.dur)) }
      return { at: step.site.at.clone(), heading: step.site.heading, pose }
    }
    if (step.type === 'turn') {
      const k = Math.min(1, lt / step.dur)
      const at = step.site.at.clone()
      at.y += TURN.high * Math.sin(Math.PI * k)
      return { at, heading: turnTo(step.site.heading, step.h1, ease(k, 0.1, 0.9)), pose: faded(step.before.clip, step.before.t, 0) }
    }
    if (step.type === 'hop') {
      // Il se tourne en se ramassant, puis saute : un cycle de l'animation de marche par saut.
      const air = THREE.MathUtils.clamp((lt - HOP.wait) / HOP.dur, 0, 1)
      const place = step.from.clone().lerp(step.to, air)
      place.y += step.high * Math.sin(Math.PI * air)
      return { at: place, heading: turnTo(step.h0, step.h1, ease(lt, 0, HOP.wait)), pose: faded('walk', air * clipLength(kind, 'walk'), 0.08) }
    }
    if (step.type === 'walk') {
      const walking = step.dur - HOP.turn
      const k = walking > 0 ? THREE.MathUtils.clamp((lt - HOP.turn) / walking, 0, 1) : 1
      const at = step.from.clone().lerp(step.to, k)
      if (manner.floor) at.y = manner.floor(at.z)
      return { at, heading: turnTo(step.h0, step.h1, ease(lt, 0, HOP.turn)), pose: faded('walk', lt) }
    }
    if (step.type === 'stroll') {
      const k = Math.min(1, lt / step.dur)
      const at = step.path.getPointAt(k)
      if (manner.floor) at.y = manner.floor(at.z)
      const way = step.path.getTangentAt(k)
      return { at, heading: headingTo(way.x, way.z), pose: faded('walk', lt) }
    }
    if (step.type === 'pivot') return { at: step.site.at.clone(), heading: turnTo(step.site.heading, step.h1, ease(lt, 0.1, step.dur - 0.1)), pose: faded('turn', lt) }
    const landing = step.dur - manner.land
    const { at, heading } = flyAt(step, Math.min(1, lt / (step.dur - manner.land / 2)), restPose())
    if (lt >= landing) {
      const time = ((lt - landing) / manner.land) * clipLength(kind, 'land')
      return { at, heading, pose: { from: { clip: 'fly', t: lt }, to: { clip: 'land', t: time }, mix: ease(lt, landing, landing + 0.12), rest: 0 } }
    }
    if (lt < manner.takeoff) return { at, heading, pose: faded('takeoff', (lt / manner.takeoff) * clipLength(kind, 'takeoff'), 0.15) }
    if (lt < manner.takeoff + 0.15) {
      const from: Frame = manner.takeoff ? { clip: 'takeoff', t: clipLength(kind, 'takeoff') } : step.before
      return { at, heading, pose: { from, to: { clip: 'fly', t: lt }, mix: ease(lt, manner.takeoff, manner.takeoff + 0.15), rest: 0 } }
    }
    const share = lt / landing
    const glide = ease(share, GLIDE[0] - 0.07, GLIDE[0] + 0.07) * (1 - ease(share, GLIDE[1] - 0.07, GLIDE[1] + 0.07))
    return { at, heading, pose: { from: { clip: 'fly', t: lt }, to: { clip: 'glide', t: lt }, mix: glide, rest: 0 } }
  }

  return {
    stay,
    play,
    repeat,
    settle,
    turn,
    hop,
    walk,
    stroll,
    pivot,
    fly,
    where: (): Site => where,
    /** Le plan : `extend` ajoute la suite quand il le faut. */
    plan: (extend: () => void): AnimatedPlan => ({ at: (t) => moment(schedule.at(t, extend), t) }),
  }
}
export type Script = ReturnType<typeof createScript>
