import * as THREE from 'three'
import { headingTo } from '@/components/House3D/garden/birds/flight'
import { seeded } from '@/components/House3D/primitives'
import { clipLength } from './model'
import { createScript, type AnimatedPlan, type Manner, type Script } from './script'
import type { AnimatedKind } from './types'

const MANNER: Manner = { slow: 1, takeoff: 0, land: 0.4, walk: 0.5 }

/** Un déroulé qui ne fait qu'une chose, puis reste là. */
const only = (todo: (script: Script) => void, kind: AnimatedKind = 'sparrow', manner: Manner = MANNER): { plan: AnimatedPlan; script: Script } => {
  const script = createScript(kind, manner, { at: new THREE.Vector3(), heading: 0 }, seeded(1))
  let done = false
  const plan = script.plan(() => {
    if (done) script.stay('idle', 100)
    else todo(script)
    done = true
  })
  // La première image fait écrire la suite.
  plan.at(0)
  return { plan, script }
}

describe('createScript : sur place', () => {
  it('rester : l’animation avance à sa vitesse, fondue avec celle d’avant ; le repos tasse peu à peu', () => {
    const { plan } = only((script) => script.stay('idle', 10, 0.5, true))
    expect(plan.at(0).pose).toMatchObject({ mix: 0, rest: 0 })
    const middle = plan.at(5)
    expect(middle.pose).toMatchObject({ to: { clip: 'idle', t: 2.5 }, mix: 1, rest: 1 })
    expect(middle.pose.posture).toBeUndefined()
    // Puis la suite part de la dernière image.
    expect(plan.at(10).pose.from).toEqual({ clip: 'idle', t: 5 })
  })

  it('jouer un nombre de fois une animation entière, ou un même morceau', () => {
    const played = only((script) => script.play('lean', 2))
    expect(played.plan.at(2 * clipLength('sparrow', 'lean') - 0.01).pose.to.clip).toBe('lean')
    const repeated = only((script) => script.repeat('peck', [2, 3], 3, 0.5))
    expect(repeated.plan.at(0).pose.to).toEqual({ clip: 'peck', t: 2 })
    expect(repeated.plan.at(2.5).pose.to.t).toBeCloseTo(2.25)
    expect(repeated.plan.at(6.1).pose.from).toEqual({ clip: 'peck', t: 3 })
  })

  it('une posture se prend, se garde et se quitte', () => {
    const { plan } = only((script) => script.settle('sit', 20), 'fox')
    expect(plan.at(0).pose.posture).toEqual({ kind: 'sit', share: 0 })
    expect(plan.at(10).pose.posture).toEqual({ kind: 'sit', share: 1 })
    expect(plan.at(19.99).pose.posture!.share).toBeLessThan(0.01)
  })

  it('se retourner d’un petit saut, ou sans saut le temps de son animation', () => {
    const turned = only((script) => script.turn(Math.PI / 2))
    expect(turned.plan.at(0.225).at.y).toBeCloseTo(0.012)
    expect(turned.script.where().heading).toBe(Math.PI / 2)
    const pivoted = only((script) => script.pivot(Math.PI / 2), 'fox')
    const half = pivoted.plan.at(clipLength('fox', 'turn') / 2)
    expect(half.at.y).toBe(0)
    expect(half.heading).toBeCloseTo(Math.PI / 4)
    expect(half.pose.to.clip).toBe('turn')
  })
})

describe('createScript : se déplacer', () => {
  const to = new THREE.Vector3(1, 0, 0)

  it('un saut : il se tourne en se ramassant, puis saute ; au cap donné, sinon celui du saut', () => {
    const { plan, script } = only((s) => s.hop(to, 0.1))
    expect(plan.at(0.1).at.x).toBe(0)
    const air = plan.at(0.27)
    expect(air.at.x).toBeCloseTo(0.5)
    expect(air.at.y).toBeCloseTo(0.1)
    expect(script.where().heading).toBeCloseTo(headingTo(1, 0))
    expect(only((s) => s.hop(to, 0.1, 1)).plan.at(0.4).heading).toBeCloseTo(1)
  })

  it('quelques pas, droit ou en suivant la hauteur du sol ; sans distance, il se tourne seulement', () => {
    const flat = only((s) => s.walk(to))
    expect(flat.plan.at(0.45 + 1).at.x).toBeCloseTo(0.5)
    const sloped = only((s) => s.walk(to), 'fox', { ...MANNER, floor: () => 2 })
    expect(sloped.plan.at(1).at.y).toBe(2)
    const still = only((s) => s.walk(new THREE.Vector3()))
    expect(still.plan.at(0.2).at.toArray()).toEqual([0, 0, 0])
  })

  it('une marche d’une traite le long d’un chemin, le cap suivant le chemin', () => {
    const path = new THREE.LineCurve3(new THREE.Vector3(), new THREE.Vector3(0, 0, 1))
    const flat = only((s) => s.stroll(path))
    const middle = flat.plan.at(1)
    expect(middle.at.z).toBeCloseTo(0.5)
    expect(middle.heading).toBeCloseTo(headingTo(0, 1))
    expect(flat.script.where().at.z).toBeCloseTo(1)
    expect(only((s) => s.stroll(path), 'fox', { ...MANNER, floor: (z) => z * 2 }).plan.at(1).at.y).toBeCloseTo(1)
  })

  it('un vol : il bat des ailes, plane au milieu, atterrit', () => {
    const site = { at: new THREE.Vector3(5, 2, 0), heading: 1 }
    const { plan, script } = only((s) => s.fly(site))
    expect(plan.at(0.05).pose).toMatchObject({ from: { clip: 'idle' }, to: { clip: 'fly' } })
    expect(script.where()).toBe(site)
    const seen: [string, number][] = []
    let t = 0.05
    for (; plan.at(t).pose.to.clip !== 'idle'; t += 0.02) seen.push([plan.at(t).pose.to.clip, plan.at(t).pose.mix])
    expect(seen.some(([clip, mix]) => clip === 'glide' && mix > 0.99)).toBe(true)
    expect(seen.at(-1)![0]).toBe('land')
    expect(plan.at(t + 1).at.distanceTo(site.at)).toBeCloseTo(0)
  })

  it('le pigeon décolle avant de voler', () => {
    const { plan } = only((s) => s.fly({ at: new THREE.Vector3(5, 2, 0), heading: 1 }), 'pigeon', { ...MANNER, takeoff: 0.6 })
    expect(plan.at(0.3).pose.to.clip).toBe('takeoff')
    expect(plan.at(0.65).pose).toMatchObject({ from: { clip: 'takeoff', t: clipLength('pigeon', 'takeoff') }, to: { clip: 'fly' } })
    expect(plan.at(1).pose.from.clip).toBe('fly')
  })
})
