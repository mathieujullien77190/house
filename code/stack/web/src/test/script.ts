import * as THREE from 'three'
import { headingTo } from '@/components/House3D/garden/birds/flight'
import type { Script } from '@/components/House3D/garden/birds/animated/script'
import type { Site } from '@/components/House3D/garden/birds/animated/spots'

// Un faux déroulé : il note ce que la vie d'un oiseau lui demande, sans temps ni animation.

export type Call = [string, ...unknown[]]

export const recorder = (start: Site) => {
  const calls: Call[] = []
  let where = start
  let extend: () => void = () => undefined
  const note = (...call: Call): void => {
    calls.push(call)
  }
  const to = (at: THREE.Vector3, heading = headingTo(at.x - where.at.x, at.z - where.at.z)): void => {
    where = { at, heading }
  }
  const script: Script = {
    stay: (...args) => note('stay', ...args),
    play: (...args) => note('play', ...args),
    repeat: (...args) => note('repeat', ...args),
    settle: (...args) => note('settle', ...args),
    turn: (heading) => {
      note('turn', heading)
      where = { at: where.at, heading }
    },
    about: () => {
      note('about')
      where = { at: where.at, heading: where.heading + Math.PI }
    },
    hop: (at, high, face) => {
      note('hop', at, high)
      to(at, face)
    },
    walk: (at) => {
      note('walk', at)
      to(at)
    },
    stroll: (path) => {
      note('stroll', path)
      const way = path.getTangentAt(1)
      to(path.getPointAt(1), headingTo(way.x, way.z))
    },
    pivot: (heading) => {
      note('pivot', heading)
      where = { at: where.at, heading }
    },
    fly: (site, stages) => {
      note('fly', site, stages)
      where = site
    },
    where: () => where,
    plan: (next) => {
      extend = next
      return { at: () => ({ at: where.at, heading: where.heading, pose: { from: { clip: 'idle', t: 0 }, to: { clip: 'idle', t: 0 }, mix: 1, rest: 0 } }) }
    },
  }
  return { script, calls, extend: (times = 1) => Array.from({ length: times }).forEach(() => extend()) }
}
