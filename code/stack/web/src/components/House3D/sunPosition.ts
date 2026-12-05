const RAD = Math.PI / 180
const DAY_MS = 86_400_000
const JULIAN_1970 = 2_440_588
const JULIAN_2000 = 2_451_545
const OBLIQUITY = RAD * 23.4397

/** Où est le soleil : sa hauteur au-dessus de l'horizon et son azimut (du nord vers l'est, dans le sens des aiguilles d'une montre), en radians. */
export interface SunPosition {
  altitude: number
  azimuth: number
}

/**
 * La position du soleil à une date et un lieu (formules astronomiques usuelles, à quelques minutes d'arc près : largement assez pour des ombres).
 * `latitude` et `longitude` en degrés (la longitude est positive vers l'est).
 */
export const sunPosition = (date: Date, latitude: number, longitude: number): SunPosition => {
  const days = date.valueOf() / DAY_MS - 0.5 + JULIAN_1970 - JULIAN_2000
  const anomaly = RAD * (357.5291 + 0.98560028 * days)
  const equation = RAD * (1.9148 * Math.sin(anomaly) + 0.02 * Math.sin(2 * anomaly) + 0.0003 * Math.sin(3 * anomaly))
  const longitudeOfSun = anomaly + equation + RAD * 102.9372 + Math.PI
  const declination = Math.asin(Math.sin(OBLIQUITY) * Math.sin(longitudeOfSun))
  const rightAscension = Math.atan2(Math.sin(longitudeOfSun) * Math.cos(OBLIQUITY), Math.cos(longitudeOfSun))
  const hourAngle = RAD * (280.16 + 360.9856235 * days) - RAD * -longitude - rightAscension
  const phi = RAD * latitude
  const altitude = Math.asin(Math.sin(phi) * Math.sin(declination) + Math.cos(phi) * Math.cos(declination) * Math.cos(hourAngle))
  // Mesuré depuis le sud vers l'ouest : on le ramène au nord, vers l'est.
  const fromSouth = Math.atan2(Math.sin(hourAngle), Math.cos(hourAngle) * Math.sin(phi) - Math.tan(declination) * Math.cos(phi))
  return { altitude, azimuth: (fromSouth + Math.PI + 2 * Math.PI) % (2 * Math.PI) }
}
