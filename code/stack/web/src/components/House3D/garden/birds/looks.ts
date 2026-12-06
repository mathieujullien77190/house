import type { ModelKind, Look } from './types'

/** La face blanche du pic. */
const WOODPECKER_FACE = [
  [-40, -40],
  [120, -40],
  [168, 40],
  [196, 80],
  [200, 125],
  [180, 160],
  [140, 178],
  [90, 180],
  [40, 172],
  [-40, 168],
]
/** La queue courante : trois longues plumes en éventail. */
const FAN = {
  feathers: [
    [0, 0, 0],
    [0.2, 0.22, -0.07],
    [-0.2, -0.22, -0.07],
  ],
  depth: 0.13,
  bevel: 0.06,
  long: 1,
}

/** L'allure de chaque espèce. */
export const LOOKS: Record<ModelKind, Look> = {
  // Ardoise, face blanche soulignée d'un trait, calotte rouge, long bec jaune, ailes et queue sombres.
  woodpecker: {
    base: 0x4f5f5c,
    patches: [[WOODPECKER_FACE, 0xf7f3f8]],
    line: 0x33433f,
    eye: { at: [132, 110], rim: [22, 23, 0xf7f3f8], pupil: [20, 21, 0x25222e] },
    beak: { at: [20, 114], radius: 0.27, blunt: 0, length: 1.05, tilt: 0.08, flat: 0.8, hinge: 0.52, rise: 0.03, color: 0xf4d640 },
    crest: {
      color: 0xf25c4d,
      shapes: [
        {
          points: [
            [52, 70],
            [50, 36],
            [72, 8],
            [108, -8],
            [150, -8],
            [185, 8],
            [206, 36],
            [204, 62],
            [170, 50],
            [120, 40],
            [80, 50],
          ],
          depth: 0.34,
          bevel: 0.15,
          z: 0,
        },
      ],
    },
    wing: { base: 0x33433f, stripes: null },
    tail: { ...FAN, color: 0x33433f },
    leg: 0x8b9997,
  },
}
