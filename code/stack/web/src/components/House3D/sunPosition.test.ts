import { sunPosition } from './sunPosition'

const [LAT, LON] = [48.5175, 2.6403]
const degrees = (radians: number): number => (radians * 180) / Math.PI

describe('sunPosition', () => {
  it('midi solaire de décembre : bas sur l’horizon (environ 18°), au sud', () => {
    const { altitude, azimuth } = sunPosition(new Date('2026-12-04T11:10:00Z'), LAT, LON)
    expect(degrees(altitude)).toBeGreaterThan(16)
    expect(degrees(altitude)).toBeLessThan(21)
    expect(degrees(azimuth)).toBeGreaterThan(170)
    expect(degrees(azimuth)).toBeLessThan(190)
  })
  it('midi solaire de juin : haut dans le ciel (environ 65°)', () => {
    const { altitude } = sunPosition(new Date('2026-06-21T10:50:00Z'), LAT, LON)
    expect(degrees(altitude)).toBeGreaterThan(62)
    expect(degrees(altitude)).toBeLessThan(67)
  })
  it('le matin à l’est, le soir à l’ouest', () => {
    expect(degrees(sunPosition(new Date('2026-03-20T07:00:00Z'), LAT, LON).azimuth)).toBeLessThan(120)
    expect(degrees(sunPosition(new Date('2026-03-20T16:00:00Z'), LAT, LON).azimuth)).toBeGreaterThan(240)
  })
  it('la nuit : sous l’horizon', () => {
    expect(sunPosition(new Date('2026-12-04T00:00:00Z'), LAT, LON).altitude).toBeLessThan(0)
  })
})
