import { stubCanvasContext } from '@/test/canvas'
import { buildBird } from './model'
import { applyPose, poseAt, restPose } from './pose'
import type { Pose } from './types'

const posed = (over: Partial<Pose>) => {
  const model = buildBird('woodpecker')
  const eye = vi.spyOn(model, 'setEye')
  applyPose(model, { ...restPose(), ...over })
  return { model, eye }
}

describe('les poses', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('au repos, et éveillé à un instant de son plan', () => {
    expect(Object.values(restPose()).every((value) => value === 0)).toBe(true)
    expect(poseAt(2)).toMatchObject({ t: 2, walk: 0 })
    expect(poseAt(2).blink).toBeCloseTo(2)
    const { model, eye } = posed({})
    expect(model.body.rotation.z).toBeCloseTo(0)
    expect(eye).toHaveBeenLastCalledWith(1)
  })

  it('accroupi, pattes repliées, agrippé à un tronc', () => {
    expect(posed({ crouch: 1 }).model.body.position.y).toBeCloseTo(-0.1)
    expect(posed({ tuck: 1 }).model.legs[0].hip.rotation.z).toBeCloseTo(0.7)
    const clinging = posed({ cling: 1, knock: 1 })
    expect(clinging.model.legs[0].hip.rotation.z).toBeCloseTo(-0.8)
    expect(clinging.model.body.rotation.z).toBeCloseTo(0.3)
    expect(clinging.model.tail.rotation.z).toBeLessThan(-0.7)
  })

  it('la marche lève un pied pendant que l’autre glisse', () => {
    const { model } = posed({ walk: 0.5 })
    const [left, right] = model.legs
    expect(Math.abs(left.hip.position.y - right.hip.position.y)).toBeGreaterThan(0.05)
    expect(left.foot.rotation.z).toBeCloseTo(-left.hip.rotation.z)
  })

  it('les doigts se ferment autour d’un perchoir, pas plus qu’un maximum', () => {
    expect(posed({}).model.legs[0].toes[0].p1.rotation.z).toBeCloseTo(0)
    expect(posed({ grip: 1 }).model.legs[0].toes[0].p1.rotation.z).toBeLessThan(0)
    expect(posed({ grip: 0.001 }).model.legs[0].toes[0].p1.rotation.z).toBeCloseTo(-1.1)
  })

  it('picorer penche le corps ; chanter ouvre le bec', () => {
    expect(posed({ peck: 1 }).model.body.rotation.z).toBeGreaterThan(0.5)
    expect(posed({ peck: 0.2 }).model.body.rotation.z).toBeGreaterThan(0)
    expect(posed({ sing: 1 }).model.jaw.rotation.z).toBeGreaterThan(0)
  })

  it('les ailes : une bouffée de battements quand il les secoue, de pleins battements en vol, étendues en planant', () => {
    const at = (over: Partial<Pose>) => -posed(over).model.wings[0].rotation.x
    expect(at({})).toBeCloseTo(0.04)
    expect(at({ wings: 0.65 })).toBeGreaterThan(0.2)
    expect(at({ wings: 2 })).toBeCloseTo(0.04)
    expect(at({ flap: 1, t: 0 })).toBeCloseTo(0.85)
    expect(at({ flap: 1, glide: 1 })).toBeCloseTo(1.42)
  })

  it('il cligne de temps en temps ; endormi, l’œil est fermé ou entrouvert', () => {
    expect(posed({ blink: 0.1 }).eye.mock.calls.at(-1)![0]).toBeCloseTo(0)
    expect(posed({ blink: 1 }).eye).toHaveBeenLastCalledWith(1)
    expect(posed({ sleep: 1, peek: 0.3 }).eye).toHaveBeenLastCalledWith(0.3)
  })
})
