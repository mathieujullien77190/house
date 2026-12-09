import * as THREE from 'three'
import type { Cable } from '@/lib/api'
import { linkIconOf } from './linkIcons'
import { CABLE_COLOR, CABLE_RADIUS } from './constants'

/** Les câbles dans la scène. */
export interface CableLayer {
  /** Remplace tous les câbles dessinés (un tronçon par paire de sommets, un nœud à chaque sommet, l'icône RJ45 au milieu). */
  apply: (cables: Cable[]) => void
  /** Montre ou cache tous les câbles : montrés avec les liaisons de la box ; cachés sinon. */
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
