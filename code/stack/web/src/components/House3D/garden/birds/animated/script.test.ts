import * as THREE from 'three'
import { arcOf, headingTo, sweepOf, swoopOf } from '@/components/House3D/garden/birds/flight'
import { seeded } from '@/components/House3D/primitives'
import { clipLength } from '@house/objects/birds/model'
import { createScript, type AnimatedPlan, type Manner, type Script } from './script'
import type { AnimatedKind } from './types'

vi.mock('@/components/House3D/garden/birds/flight', async (original) => {
  const real = await original<typeof import('@/components/House3D/garden/birds/flight')>()
  return { ...real, arcOf: vi.fn(real.arcOf), swoopOf: vi.fn(real.swoopOf), sweepOf: vi.fn(real.sweepOf) }
})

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
    const site = { at: new THREE.Vector3(5, 0, 0), heading: 1 }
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

describe('createScript : picorer, se retourner sur le fil', () => {
  const PECKER: Manner = { ...MANNER, swoop: true, stoop: true }
  /** Les images d'une suite de coups de bec d'une seconde chacun. */
  const pecks = (manner: Manner, times = 30) => {
    const { plan } = only((s) => s.repeat('peck', [3, 4], times), 'sparrow', manner)
    return Array.from({ length: times }, (_, index) => plan.at(index + 0.5).pose)
  }

  it('un petit oiseau plonge à chaque coup, devant, à droite ou à gauche', () => {
    const poses = pecks(PECKER)
    expect(poses.every((pose) => pose.stoop === 1)).toBe(true)
    expect(new Set(poses.map((pose) => Math.round(pose.aside!) || 0))).toEqual(new Set([-1, 0, 1]))
    // Entre deux coups, il est relevé.
    const { plan } = only((s) => s.repeat('peck', [3, 4], 2), 'sparrow', PECKER)
    expect(plan.at(0).pose.stoop).toBe(0)
    expect(plan.at(0.99).pose.stoop).toBe(0)
  })

  it('sans `stoop`, il ne se penche pas en plus ; un gros oiseau ne change rien', () => {
    const tit = pecks({ ...MANNER, swoop: true })
    expect(tit.every((pose) => pose.stoop === undefined)).toBe(true)
    expect(tit.some((pose) => pose.aside !== 0)).toBe(true)
    expect(pecks(MANNER).every((pose) => pose.aside === undefined && pose.stoop === undefined)).toBe(true)
  })

  it('un demi-tour sur place, sans saut', () => {
    const { plan, script } = only((s) => s.about())
    expect(plan.at(0.225).at.y).toBe(0)
    expect(script.where().heading).toBeCloseTo(Math.PI)
  })
})

describe('createScript : les vols', () => {
  // Loin de la maison : à travers elle, le vol par paliers laisse la place au vol ordinaire.
  const high = { at: new THREE.Vector3(105, 3, 100), heading: 0 }
  const ground = { at: new THREE.Vector3(100, 0, 100), heading: 0 }
  const small: Manner = { ...MANNER, swoop: true }
  const big: Manner = { ...MANNER, sweep: true }
  beforeEach(() => {
    vi.mocked(arcOf).mockClear()
    vi.mocked(swoopOf).mockClear()
    vi.mocked(sweepOf).mockClear()
  })
  /** Toutes les images d'un vol jusqu'à `to`, tous les 20 ms. */
  const flown = (manner: Manner, from: typeof high, to: typeof high, stages?: number) => {
    const script = createScript('sparrow', manner, from, seeded(1))
    let done = false
    const plan = script.plan(() => {
      if (done) script.stay('idle', 100)
      else script.fly(to, stages)
      done = true
    })
    const poses = []
    for (let t = 0; plan.at(t).pose.to.clip !== 'idle' || t < 0.1; t += 0.02) poses.push(plan.at(t).pose)
    return poses
  }

  it('un petit oiseau vole par paliers dès 60 cm de dénivelé, au nombre voulu ; 0 : aucun', () => {
    flown(small, ground, high)
    flown(small, high, ground, 1)
    expect(vi.mocked(swoopOf).mock.calls.map((call) => call[3])).toEqual([undefined, 1])
    flown(small, high, ground, 0)
    flown(small, ground, { at: new THREE.Vector3(103, 0.5, 100), heading: 0 })
    expect(swoopOf).toHaveBeenCalledTimes(2)
    expect(arcOf).toHaveBeenCalledTimes(2)
  })

  it('un gros oiseau descend en grand arc, mais monte comme les autres', () => {
    flown(big, high, ground)
    expect(sweepOf).toHaveBeenCalledTimes(1)
    flown(big, ground, high)
    flown(big, high, ground, 0)
    expect(sweepOf).toHaveBeenCalledTimes(1)
  })

  it('le corps suit la pente : le nez en haut en montant, en bas en descendant, droit au départ et à l’arrivée', () => {
    const up = flown(MANNER, ground, high).map((pose) => pose.pitch ?? 0)
    const down = flown(MANNER, high, ground).map((pose) => pose.pitch ?? 0)
    expect(Math.min(...up)).toBeLessThan(-0.2)
    expect(Math.max(...down)).toBeGreaterThan(0.2)
    for (const pitch of [...up, ...down]) expect(Math.abs(pitch)).toBeLessThanOrEqual(0.7)
    expect(Math.abs(down.at(-1)!)).toBeCloseTo(0)
  })

  it('en montant il bat des ailes tout du long ; en descendant par paliers il plane entre deux', () => {
    const glides = (poses: ReturnType<typeof flown>) => poses.filter((pose) => pose.to.clip === 'glide').map((pose) => pose.mix)
    expect(Math.max(...glides(flown(MANNER, ground, high)))).toBe(0)
    const stepped = glides(flown(small, high, ground, 2))
    // Trois glissades séparées par des coups d'aile.
    const starts = stepped.filter((mix, index) => mix > 0.5 && (index === 0 || stepped[index - 1] <= 0.5))
    expect(starts).toHaveLength(3)
  })
})
