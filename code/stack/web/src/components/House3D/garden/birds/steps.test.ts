import { restPose } from './pose'
import { createSchedule, nap } from './steps'

describe('createSchedule', () => {
  it('les étapes bout à bout, allongées au besoin, oubliées une fois finies', () => {
    const schedule = createSchedule<{ dur: number; name: number }>()
    let made = 0
    const extend = vi.fn(() => {
      schedule.add({ dur: 2, name: made })
      made += 1
    })
    expect(schedule.at(0, extend)).toEqual({ dur: 2, name: 0, start: 0 })
    expect(schedule.at(1, extend).name).toBe(0)
    expect(schedule.at(5, extend)).toEqual({ dur: 2, name: 2, start: 4 })
    expect(extend).toHaveBeenCalledTimes(3)
  })
})

describe('nap', () => {
  it('tassé, les yeux fermés ; à mi-chemin un œil s’ouvre et se referme', () => {
    const asleep = restPose()
    nap(asleep, 2, 10)
    expect(asleep).toMatchObject({ crouch: 1.4, sleep: 1, peek: 0 })
    const peeking = restPose()
    nap(peeking, 5.2, 10, 1)
    expect(peeking).toMatchObject({ crouch: 1, peek: 1 })
    const woken = restPose()
    nap(woken, 10, 10)
    expect(woken.sleep).toBe(0)
  })
})
