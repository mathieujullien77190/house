import { publishShots, shotOf, shotsVersion, subscribeShots } from './sceneShots'

describe('sceneShots', () => {
  it('les vues de la vue 3D remplacent les anciennes et préviennent les directs ; une série vide ne change rien', () => {
    const listener = vi.fn()
    const stop = subscribeShots(listener)
    expect(shotOf('potager')).toBeNull()
    const before = shotsVersion()
    publishShots({})
    expect(shotsVersion()).toBe(before)
    expect(listener).not.toHaveBeenCalled()
    publishShots({ potager: 'data:a', portail: 'data:b' })
    publishShots({ potager: 'data:c' })
    expect(shotOf('potager')).toBe('data:c')
    expect(shotOf('portail')).toBe('data:b')
    expect(shotsVersion()).toBe(before + 2)
    expect(listener).toHaveBeenCalledTimes(2)
    stop()
    publishShots({ potager: 'data:d' })
    expect(listener).toHaveBeenCalledTimes(2)
  })
})
