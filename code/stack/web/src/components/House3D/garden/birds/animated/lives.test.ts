import * as THREE from 'three'
import { seeded } from '@/components/House3D/primitives'
import { garden } from '@/test/birds'
import { recorder, type Call } from '@/test/script'
import { foxPlan } from './fox'
import { goldfinchPlan } from './goldfinch'
import { bout } from './ground'
import { pigeonPlan } from './pigeon'
import { createScript } from './script'
import { sparrowPlan } from './sparrow'
import { spotsOf, type Spots } from './spots'
import type { Planner } from './types'
import { visitorPlan } from './visitor'

vi.mock('./script', async (original) => ({ ...(await original<typeof import('./script')>()), createScript: vi.fn() }))

const spots = (over: Partial<Spots> = {}, seed = 3): Spots => ({ ...spotsOf(garden(), seeded(seed))!, ...over })

/** La vie d'un oiseau, déroulée `times` fois sur le faux déroulé. */
const live = (planner: Planner, times = 60, seed = 5, given = spots()) => {
  let made = recorder(given.grass())
  vi.mocked(createScript).mockImplementation((_kind, _manner, start) => {
    made = recorder(start)
    return made.script
  })
  expect(planner(given, seeded(seed))).not.toBeNull()
  made.extend(times)
  return made.calls
}

const named = (calls: Call[], name: string) => calls.filter((call) => call[0] === name)
/** La plus longue suite de sauts sans un coup de bec. */
const longestHops = (calls: Call[]) => {
  let [run, most] = [0, 0]
  for (const [name] of calls) {
    run = name === 'hop' ? run + 1 : 0
    most = Math.max(most, run)
  }
  return most
}
const heightsFlown = (calls: Call[]) => named(calls, 'fly').map((call) => (call[1] as { at: THREE.Vector3 }).at.y)
/** Le nombre de paliers demandé à chaque vol. */
const stagesFlown = (calls: Call[]) => named(calls, 'fly').map((call) => call[2])

describe('bout : une série au sol', () => {
  const run = (draws: number[], next = true) => {
    const made = recorder({ at: new THREE.Vector3(), heading: 0 })
    const peck = vi.fn()
    const queue = [...draws]
    const given = spots({ step: (from) => (next ? { to: from.clone().add(new THREE.Vector3(0.1, 0, 0)), aim: 0 } : null) })
    bout(made.script, given, () => queue.shift() ?? 0, peck)
    return { calls: made.calls, peck }
  }
  // La direction, le nombre (le moins : trois), les sauts (longueur, cap suivant), puis le tirage de ce qui suit.
  const hops = (then: number[]) => [0, 0, 0, 0.5, 0, 0.5, 0, 0.5, ...then]

  it('trois à dix sauts, puis il picore', () => {
    const least = run(hops([0.99]))
    expect(named(least.calls, 'hop')).toHaveLength(3)
    expect(least.peck).toHaveBeenCalledTimes(1)
    expect(named(run([0, 0.99]).calls, 'hop')).toHaveLength(10)
  })

  it('puis, de temps en temps, il se penche, regarde ou se repose', () => {
    expect(run(hops([0.05])).calls.at(-1)).toEqual(['play', 'lean'])
    expect(run(hops([0.15, 0])).calls.at(-1)).toEqual(['stay', 'idle', 1.5])
    expect(run(hops([0.25, 0])).calls.at(-1)).toEqual(['stay', 'idle', 4, 0.45, true])
    expect(run(hops([0.9])).calls.map(([name]) => name)).toEqual(['hop', 'hop', 'hop'])
  })

  it('sans place pour sauter, il picore sur place', () => {
    const { calls, peck } = run([0, 0.9, 0.9, 0.9], false)
    expect(calls).toEqual([])
    expect(peck).toHaveBeenCalledTimes(1)
  })
})

describe('sparrowPlan', () => {
  it('sans fil, pas de moineau', () => {
    expect(sparrowPlan(spots({ wire: null }), seeded(1))).toBeNull()
  })

  it('des sauts de suite, un à trois coups de bec ; il vole sur le fil ou plus loin, puis redescend', () => {
    const calls = live(sparrowPlan)
    expect(longestHops(calls)).toBeGreaterThanOrEqual(3)
    expect(longestHops(calls)).toBeLessThanOrEqual(10)
    expect(new Set(named(calls, 'repeat').map((call) => call[3]))).toEqual(new Set([1, 2, 3]))
    const heights = heightsFlown(calls)
    expect(heights.some((y) => y > 2)).toBe(true)
    expect(heights.some((y) => Math.abs(y) < 1e-6)).toBe(true)
    expect(named(calls, 'play').some((call) => call[1] === 'lean')).toBe(true)
    // Jamais de paliers ; un demi-tour à chaque passage sur le fil.
    expect(new Set(stagesFlown(calls))).toEqual(new Set([0]))
    expect(named(calls, 'about')).toHaveLength(heights.filter((y) => y > 2).length)
  })
})

describe('goldfinchPlan', () => {
  it('sans fil, pas de chardonneret', () => {
    expect(goldfinchPlan(spots({ wire: null }), seeded(1))).toBeNull()
  })

  it('il picore longtemps, chante parfois, va de temps en temps dans la mangeoire', () => {
    const calls = live(goldfinchPlan, 120)
    for (const [, clip, , times, speed] of named(calls, 'repeat')) {
      expect(clip).toBe('peck')
      expect(times).toBeGreaterThanOrEqual(2)
      expect(times).toBeLessThanOrEqual(3)
      expect(speed).toBe(1.1)
    }
    const heights = heightsFlown(calls)
    expect(heights.some((y) => Math.abs(y - 1.3) < 1e-6)).toBe(true)
    expect(heights.some((y) => y > 2)).toBe(true)
    expect(heights.some((y) => Math.abs(y) < 1e-6)).toBe(true)
    expect(named(calls, 'play').some((call) => call[1] === 'sing')).toBe(true)
    // Un seul palier pour entrer dans la mangeoire, aucun pour la quitter.
    const stages = stagesFlown(calls)
    heights.forEach((y, index) => {
      if (Math.abs(y - 1.3) > 1e-6) return
      expect(stages[index]).toBe(1)
      if (index + 1 < stages.length) expect(stages[index + 1]).toBe(0)
    })
    expect(named(calls, 'about')).toHaveLength(heights.filter((y) => y > 2).length)
  })
})

describe('visitorPlan : les mésanges', () => {
  it('sans fil, pas de mésange', () => {
    expect(visitorPlan('greatTit')(spots({ wire: null }), seeded(1))).toBeNull()
  })

  it('elle attend longtemps à l’écart, puis dans le plateau : un à trois coups de bec, avance, demi-tour ou les deux', () => {
    const calls = live(visitorPlan('greatTit'))
    expect(heightsFlown(calls).filter((y) => Math.abs(y - 1.3) < 1e-6)).toHaveLength(60)
    expect(new Set(named(calls, 'repeat').map((call) => call[3]))).toEqual(new Set([1, 2, 3]))
    expect(named(calls, 'repeat')).toHaveLength(120)
    for (const name of ['hop', 'turn']) {
      expect(named(calls, name).length).toBeGreaterThan(0)
      expect(named(calls, name).length).toBeLessThan(60)
    }
    expect(named(calls, 'play').every((call) => call[1] === 'lean' && call[2] === 2)).toBe(true)
    // Un demi-tour sur le fil à chaque attente.
    expect(named(calls, 'about')).toHaveLength(heightsFlown(calls).filter((y) => y > 2).length)
  })
})

describe('pigeonPlan', () => {
  it('sans fil, pas de pigeon', () => {
    expect(pigeonPlan(spots({ wire: null }), seeded(1))).toBeNull()
  })

  it('sur le fil, puis longtemps au sol à marcher et picorer, puis de nouveau le fil', () => {
    const calls = live(pigeonPlan, 20)
    const heights = heightsFlown(calls)
    expect(heights.filter((y) => y > 2)).toHaveLength(20)
    expect(named(calls, 'about').length).toBeGreaterThanOrEqual(20)
    expect(heights.filter((y) => Math.abs(y) < 1e-6)).toHaveLength(20)
    expect(named(calls, 'walk').length).toBeGreaterThan(100)
    expect(named(calls, 'repeat').every((call) => call[1] === 'peck')).toBe(true)
  })

  it('sans place pour marcher, il picore sur place', () => {
    const calls = live(pigeonPlan, 3, 5, spots({ step: () => null }))
    expect(named(calls, 'walk')).toHaveLength(0)
    expect(named(calls, 'repeat').length).toBeGreaterThan(0)
  })
})

describe('foxPlan : le renard', () => {
  it('sans toit, pas de renard', () => {
    expect(foxPlan(spots({ roof: null }), seeded(1))).toBeNull()
  })

  it('des lignes parfois avec un virage, une pause puis demi-tour, et de longs arrêts : assis, couché ou debout, chacun borné', () => {
    const calls = live(foxPlan, 80)
    const paths = named(calls, 'stroll').map((call) => (call[1] as THREE.Curve<THREE.Vector3>).constructor.name)
    expect(new Set(paths)).toEqual(new Set(['LineCurve3', 'CurvePath']))
    expect(named(calls, 'fly')).toHaveLength(0)
    expect(named(calls, 'hop')).toHaveLength(0)
    const settles = named(calls, 'settle')
    const lengths = (posture: string) => settles.filter((call) => call[1] === posture).map((call) => call[2] as number)
    expect(lengths('sit').length).toBeGreaterThan(0)
    expect(lengths('lie').length).toBeGreaterThan(0)
    expect(Math.max(...lengths('sit'))).toBeLessThanOrEqual(60)
    expect(Math.max(...lengths('lie'))).toBeLessThanOrEqual(300)
    // Debout : il regarde, flaire, puis reste là.
    expect(named(calls, 'play').some((call) => call[1] === 'lean')).toBe(true)
    expect(named(calls, 'stay').every((call) => (call[2] as number) <= 30)).toBe(true)
    // Un demi-tour après chaque ligne.
    expect(named(calls, 'pivot')).toHaveLength(named(calls, 'stroll').length)
  })
})
