import * as THREE from 'three'
import type { Cable } from '@/lib/api'
import { linkIconOf } from './linkIcons'
import { CABLE_COLOR, CABLE_DIRECTIONS, CABLE_RADIUS, CABLE_STEP, type CableDirection } from './constants'

const round = (value: number): number => Math.round(value * 1000) / 1000

/**
 * Allonge un câble d'un pas dans une direction. Un pas dans le prolongement du dernier tronçon le rallonge sans ajouter de sommet (un sommet n'apparaît qu'à un changement de direction).
 */
export const extendCable = (points: Cable['points'], direction: CableDirection): Cable['points'] => {
  const step = CABLE_DIRECTIONS[direction]
  const last = points[points.length - 1]
  const next: [number, number, number] = [round(last[0] + step[0] * CABLE_STEP), round(last[1] + step[1] * CABLE_STEP), round(last[2] + step[2] * CABLE_STEP)]
  const before = points[points.length - 2]
  if (before) {
    const along = [0, 1, 2].map((axis) => last[axis] - before[axis])
    // Le dernier tronçon a la même direction que le pas : seul l'axe du pas est non nul, du même sens.
    const straight = [0, 1, 2].every((axis) => (step[axis] === 0 ? Math.abs(along[axis]) < 1e-6 : along[axis] * step[axis] > 0))
    if (straight) return [...points.slice(0, -1), next]
  }
  return [...points, next]
}

/**
 * Retire le dernier pas d'un câble (l'inverse d'`extendCable`) : le dernier tronçon raccourcit d'un pas, ou son sommet disparaît s'il n'a plus qu'un pas. Un câble réduit à son départ ne change pas.
 */
export const shortenCable = (points: Cable['points']): Cable['points'] => {
  const last = points[points.length - 1]
  const before = points[points.length - 2]
  if (!before) return points
  const way = [0, 1, 2].map((axis) => last[axis] - before[axis])
  const length = Math.hypot(way[0], way[1], way[2])
  if (length <= CABLE_STEP * 1.01) return points.slice(0, -1)
  const back: [number, number, number] = [round(last[0] - (way[0] / length) * CABLE_STEP), round(last[1] - (way[1] / length) * CABLE_STEP), round(last[2] - (way[2] / length) * CABLE_STEP)]
  return [...points.slice(0, -1), back]
}

/** Les câbles dans la scène. */
export interface CableLayer {
  /** Remplace tous les câbles dessinés (un tronçon par paire de sommets, un nœud à chaque sommet, l'icône RJ45 au milieu). */
  apply: (cables: Cable[]) => void
  /** Montre ou cache tous les câbles : montrés en mode édition, ou quand on clique sur la box ; cachés sinon. */
  show: (on: boolean) => void
}

/** Un tronçon (un cylindre de 6 mm de rayon) par paire de sommets, un nœud rond à chaque sommet ; marqués `userData.cable` (la vue Matrix les laisse tels quels). */
export const createCables = (root: THREE.Object3D): CableLayer => {
  const group = new THREE.Group()
  group.name = 'cables'
  group.visible = false
  root.add(group)
  const material = new THREE.MeshBasicMaterial({ color: CABLE_COLOR })
  const segment = new THREE.CylinderGeometry(CABLE_RADIUS, CABLE_RADIUS, 1, 8)
  const knot = new THREE.SphereGeometry(CABLE_RADIUS, 8, 6)
  const up = new THREE.Vector3(0, 1, 0)
  const mark = <T extends THREE.Mesh>(mesh: T): T => {
    mesh.userData.cable = true
    mesh.castShadow = false
    mesh.receiveShadow = false
    return mesh
  }
  return {
    show: (on) => {
      group.visible = on
    },
    apply: (cables) => {
      group.clear()
      for (const { points } of cables) {
        // L'icône du câble réseau (RJ45), au milieu de sa longueur.
        const total = points.slice(1).reduce((sum, point, index) => sum + new THREE.Vector3(...point).distanceTo(new THREE.Vector3(...points[index])), 0)
        let walked = 0
        const middle = new THREE.Vector3(...points[0])
        for (let index = 1; index < points.length; index += 1) {
          const from = new THREE.Vector3(...points[index - 1])
          const to = new THREE.Vector3(...points[index])
          const length = from.distanceTo(to)
          if (walked + length >= total / 2) {
            middle.copy(from).lerp(to, length === 0 ? 0 : (total / 2 - walked) / length)
            break
          }
          walked += length
        }
        const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: linkIconOf('rj45'), depthTest: false, transparent: true }))
        icon.scale.set(0.16, 0.16, 1)
        icon.renderOrder = 12
        icon.position.copy(middle)
        group.add(icon)
        points.forEach((point, index) => {
          const from = new THREE.Vector3(...point)
          group.add(mark(new THREE.Mesh(knot, material)).translateX(from.x).translateY(from.y).translateZ(from.z))
          const next = points[index + 1]
          if (!next) return
          const to = new THREE.Vector3(...next)
          const way = to.clone().sub(from)
          const piece = mark(new THREE.Mesh(segment, material))
          piece.position.copy(from).addScaledVector(way, 0.5)
          piece.scale.y = way.length()
          piece.quaternion.setFromUnitVectors(up, way.normalize())
          group.add(piece)
        })
      }
    },
  }
}
