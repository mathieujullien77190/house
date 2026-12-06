import { createSchedule } from './steps'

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
