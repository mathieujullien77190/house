import * as THREE from 'three'
import { buildAnimated, clipLength, clipNames, type AnimatedModel } from './model'
import { SPECIES } from './species'
import type { AnimatedKind, AnimatedPose } from './types'

const KINDS: AnimatedKind[] = ['sparrow', 'greatTit', 'crestedTit', 'goldfinch', 'pigeon', 'fox']

const idle: AnimatedPose = { from: { clip: 'idle', t: 0 }, to: { clip: 'idle', t: 0 }, mix: 1, rest: 0 }
const boneOf = (model: AnimatedModel, name: string) => model.bird.getObjectByName(name) as THREE.Bone
const shown = (model: AnimatedModel) => {
  const names: string[] = []
  model.bird.traverse((object) => {
    if ((object as THREE.SkinnedMesh).isSkinnedMesh && object.visible) names.push(object.name)
  })
  return names
}
/** La place de tous les os, après avoir pris cette pose. */
const bonesAt = (model: AnimatedModel, pose: AnimatedPose) => {
  model.apply(pose)
  const values: number[] = []
  model.bird.traverse((object) => {
    if ((object as THREE.Bone).isBone) values.push(...object.position.toArray(), ...object.quaternion.toArray().slice(0, 4).map(Number))
  })
  return values
}
const same = (one: number[], other: number[]) => one.every((value, index) => Math.abs(value - other[index]) < 1e-3)

describe('buildAnimated', () => {
  it.each(KINDS)('%s : des maillages articulés, les pieds au sol, une longueur', (kind) => {
    const model = buildAnimated(kind)
    expect(model.length).toBeGreaterThan(0)
    expect(shown(model)).toContain('body')
    const again = buildAnimated(kind)
    const meshOf = (made: AnimatedModel) => made.bird.getObjectByName('body') as THREE.SkinnedMesh
    // La forme et la palette sont décodées une seule fois ; les os sont à chacun.
    expect(meshOf(again).geometry).toBe(meshOf(model).geometry)
    expect(meshOf(again).material).toBe(meshOf(model).material)
    expect(meshOf(again).skeleton).not.toBe(meshOf(model).skeleton)
  })

  it('les ailes s’ouvrent en vol, d’après l’animation qui domine', () => {
    const model = buildAnimated('sparrow')
    const closed = shown(model)
    model.apply({ ...idle, to: { clip: 'fly', t: 0.1 } })
    expect(shown(model)).not.toEqual(closed)
    model.apply({ ...idle, to: { clip: 'fly', t: 0.1 }, mix: 0.2 })
    expect(shown(model)).toEqual(closed)
  })

  it('une animation en boucle recommence, une autre s’arrête à sa fin ; deux animations se mêlent', () => {
    const model = buildAnimated('pigeon')
    const long = clipLength('pigeon', 'walk')
    const walk = (t: number, mix = 1) => bonesAt(model, { ...idle, to: { clip: 'walk', t }, mix })
    const quarter = walk(long / 4)
    expect(same(walk(long * 1.25), quarter)).toBe(true)
    expect(same(walk(-long * 0.75), quarter)).toBe(true)
    const land = (t: number) => bonesAt(model, { ...idle, to: { clip: 'land', t } })
    expect(same(land(99), land(clipLength('pigeon', 'land')))).toBe(true)
    const still = bonesAt(model, idle)
    expect(same(walk(long / 4, 0.5), quarter)).toBe(false)
    expect(same(walk(long / 4, 0.5), still)).toBe(false)
  })

  it('au repos, la tête rentre et le dos descend', () => {
    const model = buildAnimated('sparrow')
    const spine = boneOf(model, 'spine_joint').position.y
    const head = boneOf(model, 'head_joint').quaternion.clone()
    model.apply({ ...idle, rest: 1 })
    expect(spine - boneOf(model, 'spine_joint').position.y).toBeCloseTo(0.07 * model.length)
    expect(boneOf(model, 'head_joint').quaternion.angleTo(head)).toBeCloseTo(0.28, 2)
  })

  it('penché, de côté et selon la pente : le dos et la tête tournent, en plus de l’animation', () => {
    const model = buildAnimated('sparrow')
    const turned = (pose: Partial<AnimatedPose>) => {
      model.apply(idle)
      const before = [boneOf(model, 'spine_joint').quaternion.clone(), boneOf(model, 'head_joint').quaternion.clone()]
      model.apply({ ...idle, ...pose })
      return [boneOf(model, 'spine_joint').quaternion.angleTo(before[0]), boneOf(model, 'head_joint').quaternion.angleTo(before[1])]
    }
    const [bent, nod] = turned({ stoop: 1 })
    expect(bent).toBeCloseTo(0.6, 2)
    expect(nod).toBeCloseTo(0.3, 2)
    const [back, neck] = turned({ aside: -1 })
    expect(back).toBeCloseTo(0.3, 2)
    expect(neck).toBeCloseTo(0.35, 2)
    const [tilt, still] = turned({ pitch: 0.5 })
    expect(tilt).toBeCloseTo(0.5, 2)
    expect(still).toBeCloseTo(0)
  })

  it('le renard, sans ce dos-là, ne tourne que la tête', () => {
    const model = buildAnimated('fox')
    model.apply(idle)
    const head = boneOf(model, 'head_joint').quaternion.clone()
    model.apply({ ...idle, stoop: 1, aside: 1, pitch: 0.5 })
    expect(boneOf(model, 'head_joint').quaternion.angleTo(head)).toBeGreaterThan(0.1)
  })

  it('le renard s’assied et se couche : le bassin descend et les os basculent, à la part voulue', () => {
    const model = buildAnimated('fox')
    const pelvis = () => boneOf(model, 'pelvis_joint')
    model.apply(idle)
    const standing = pelvis().position.y
    const upright = pelvis().quaternion.clone()
    for (const [kind, drop] of [
      ['sit', 0.13],
      ['lie', 0.14],
    ] as const) {
      model.apply({ ...idle, rest: 1, posture: { kind, share: 1 } })
      expect(standing - pelvis().position.y).toBeCloseTo(drop * model.length)
    }
    model.apply({ ...idle, posture: { kind: 'sit', share: 0.5 } })
    expect(pelvis().quaternion.angleTo(upright)).toBeCloseTo(0.315, 2)
  })
})

describe('les animations d’un animal', () => {
  it.each(KINDS)('%s : un nom, une longueur réelle et des animations qui durent', (kind) => {
    expect(SPECIES[kind].name).not.toBe('')
    expect(SPECIES[kind].length).toBeGreaterThan(0)
    expect(clipNames(kind)).toContain('idle')
    for (const clip of clipNames(kind)) expect(clipLength(kind, clip)).toBeGreaterThan(0)
  })
})
