import * as THREE from 'three'
import { headingTo } from '@/components/House3D/garden/birds/flight'
import { perchAt } from '@/components/House3D/garden/birds/places'
import type { Feeder, Perch, Places } from '@/components/House3D/garden/birds/types'

/** Un endroit pour les pieds, et le cap de l'oiseau. */
export interface Site {
  at: THREE.Vector3
  heading: number
}

/** Le sol : la pelouse autour du pied de la mangeoire, entre ces distances (m), sans dépasser vers la terrasse (x) ni le mur (z). */
const GROUND = { near: 0.3, far: 2.4, x: 2.2, z: 2.1 }
/** Sur le toit de la cage, le renard reste à cette distance des bords (m). */
const EDGE = 0.32
/** Le fil : les tronçons les plus proches de la mangeoire ; `gap` : l'écart (m) entre deux oiseaux ; `tries` : les essais pour trouver une place libre. */
const NEAR = { wires: 10, gap: 0.5, tries: 60 }

/** Les places du fil que chaque oiseau tient (une liste par oiseau, partagée entre eux) : la dernière où il est allé et la précédente, qu'il peut occuper encore. */
export type Held = THREE.Vector3[][]

/**
 * Les endroits du jardin où vont les oiseaux, tirés avec `draw` : le sol, le fil (null s'il n'y en a pas),
 * le plateau de la mangeoire. Null sans mangeoire (son pied repère le sol).
 */
export const spotsOf = ({ perches, feeder, roof }: Places, draw: () => number, held: Held = []) => {
  if (!feeder) return null
  const { matrix, side, wall, above } = feeder as Feeder
  const foot = new THREE.Vector3(0, -above, 0).applyMatrix4(matrix)
  const away = (perch: Perch): number => Math.hypot((perch.a.x + perch.b.x) / 2 - foot.x, (perch.a.z + perch.b.z) / 2 - foot.z)
  const nearest = (list: Perch[], count: number): Perch[] => [...list].sort((a, b) => away(a) - away(b)).slice(0, count)
  // En travers d'un perchoir, d'un côté ou de l'autre.
  const on = (list: Perch[], from = 0.2, to = 0.8): (() => Site) | null =>
    list.length === 0
      ? null
      : () => {
          const perch = list[Math.floor(draw() * list.length)]
          return { at: perchAt(perch, from + draw() * (to - from)), heading: perch.heading + (draw() < 0.5 ? Math.PI : 0) }
        }

  const onGround = (x: number, z: number): boolean => {
    const [dx, dz] = [x - foot.x, z - foot.z]
    const far = Math.hypot(dx, dz)
    return far >= GROUND.near && far <= GROUND.far && dx <= GROUND.x && dz <= GROUND.z
  }
  const grass = (): Site => {
    for (;;) {
      const x = foot.x + (draw() - 0.5) * 2 * GROUND.far
      const z = foot.z + (draw() - 0.5) * 2 * GROUND.far
      if (onGround(x, z)) return { at: new THREE.Vector3(x, foot.y, z), heading: draw() * 2 * Math.PI }
    }
  }
  // Un pas au sol de `far` m dans la direction `aim` (une autre s'il sort de la pelouse) ; null s'il n'y en a pas.
  const step = (from: THREE.Vector3, aim: number, far: number): { to: THREE.Vector3; aim: number } | null => {
    for (let tries = 0; tries < 12; tries += 1) {
      const x = from.x + Math.cos(aim) * far
      const z = from.z + Math.sin(aim) * far
      if (onGround(x, z)) return { to: new THREE.Vector3(x, foot.y, z), aim }
      aim = draw() * 2 * Math.PI
    }
    return null
  }
  // Le plateau, traversé au cap `heading` : deux places dans cet axe, de part et d'autre de son milieu.
  const middle = new THREE.Vector3().applyMatrix4(matrix)
  const tray = (heading: number): { back: THREE.Vector3; front: THREE.Vector3 } => {
    const reach = (side / 2 - wall - 0.045) * (0.5 + draw() * 0.3)
    const ahead = new THREE.Vector3(-Math.cos(heading), 0, Math.sin(heading)).multiplyScalar(reach)
    return { back: middle.clone().sub(ahead), front: middle.clone().add(ahead) }
  }
  // La hauteur du toit à cette profondeur : à plat jusqu'à l'arête (le grillage), puis en pente (la tôle).
  const roofAt = (z: number): number => {
    if (!roof) return 0
    if (z <= roof.z[1]) return roof.y[0]
    return THREE.MathUtils.lerp(roof.y[1], roof.y[2], (z - roof.z[1]) / (roof.z[2] - roof.z[1]))
  }
  // Les quatre coins du tour du toit, en retrait des bords : les bouts des lignes que suit le renard.
  const ring = (): THREE.Vector3[] => {
    const { x, z } = roof!
    const [west, east, near, far] = [x[0] + EDGE, x[1] - EDGE, z[0] + EDGE, z[2] - EDGE]
    return [[west, near], [east, near], [east, far], [west, far]].map(([px, pz]) => new THREE.Vector3(px, roofAt(pz), pz))
  }
  // Sur le fil : à `gap` m au moins des places tenues par les autres oiseaux.
  const mine: THREE.Vector3[] = []
  held.push(mine)
  const free = (at: THREE.Vector3): boolean => held.every((other) => other === mine || other.every((taken) => taken.distanceTo(at) >= NEAR.gap))
  const anywhere = on(nearest(perches.filter((perch) => perch.wire), NEAR.wires))
  // Il s'y pose le dos au jardin (face au voisin) : le sens où il arrive. Il se retourne plus tard, avant de redescendre.
  const outward = (site: Site): Site => {
    const way = headingTo(site.at.x - foot.x, site.at.z - foot.z)
    return { at: site.at, heading: Math.cos(site.heading - way) >= 0 ? site.heading : site.heading + Math.PI }
  }
  const wire = anywhere
    ? (): Site => {
        let site = anywhere()
        for (let tries = 1; tries < NEAR.tries && !free(site.at); tries += 1) site = anywhere()
        mine.push(site.at)
        if (mine.length > 2) mine.shift()
        return outward(site)
      }
    : null
  return {
    roof: roof ? ring : null,
    roofAt,
    grass,
    step,
    tray,
    wire,
  }
}
export type Spots = NonNullable<ReturnType<typeof spotsOf>>
