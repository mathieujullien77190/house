import { referenceInstant } from './helpers'

describe('referenceInstant', () => {
  it('le midi et demi d’aujourd’hui s’il est passé, sinon celui d’hier', () => {
    const afternoon = new Date(2026, 11, 5, 16, 0, 0)
    expect(new Date(referenceInstant(afternoon) * 1000)).toEqual(new Date(2026, 11, 5, 12, 30, 0))
    const night = new Date(2026, 11, 5, 3, 0, 0)
    expect(new Date(referenceInstant(night) * 1000)).toEqual(new Date(2026, 11, 4, 12, 30, 0))
  })
})
