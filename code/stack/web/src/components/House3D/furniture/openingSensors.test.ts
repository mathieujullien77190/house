import * as THREE from 'three'
import { ENTRY, LAYOUT, PATIO_DOOR, ROOM, SAS } from '@/components/House3D/constants'
import { openingSensors } from './openingSensors'

const built = () => {
  const group = openingSensors()
  group.updateMatrixWorld(true)
  const sensors = group.children as THREE.Group[]
  const byId = (id: string) => sensors.find((sensor) => sensor.userData.opening === id) as THREE.Group
  const facing = (id: string) => new THREE.Vector3(0, 0, 1).applyQuaternion(byId(id).quaternion)
  const magnetOf = (id: string) => {
    const [body, magnet] = byId(id).children.map((part) => part.getWorldPosition(new THREE.Vector3()))
    return magnet.sub(body)
  }
  return { sensors, byId, facing, magnetOf }
}

describe('openingSensors', () => {
  it('les douze emplacements de l’API, chacun un détecteur avec son aimant', () => {
    const { sensors } = built()
    expect(sensors.map((sensor) => sensor.userData.opening)).toEqual(['porte-fenetre', 'fenetre-bureau', 'fenetre-salon', 'fenetre-matou', 'fenetre-cuisine-1', 'fenetre-cuisine-2', 'fenetre-coin-repas', 'fenetre-sdb', 'fenetre-amis', 'fenetre-sas', 'porte-entree', 'porte-sas'])
    expect(sensors.every((sensor) => sensor.children[0].userData.openingSensor === true)).toBe(true)
  })

  it('à deux battants au milieu, en haut, tourné vers la pièce, l’aimant à côté le long du mur', () => {
    const { byId, facing, magnetOf } = built()
    const bay = byId('porte-fenetre')
    expect(bay.position.x).toBeCloseTo(ROOM.xMin + 0.01)
    expect(bay.position.y).toBeCloseTo(PATIO_DOOR.bottom + PATIO_DOOR.height - 0.13)
    expect(bay.position.z).toBeCloseTo(PATIO_DOOR.z + 0.014)
    expect(facing('porte-fenetre').x).toBeCloseTo(1)
    expect(magnetOf('porte-fenetre').z).toBeCloseTo(-0.028)
  })

  it('à trois vitres : à la jonction gauche de la vitre du milieu', () => {
    const { byId, magnetOf } = built()
    expect(byId('fenetre-salon').position.z).toBeCloseTo(LAYOUT.bays.window.z + LAYOUT.bays.window.width / 6 + 0.014)
    expect(magnetOf('fenetre-salon').z).toBeCloseTo(-0.028)
  })

  it('les deux portes d’entrée : côté intérieur, près de la serrure, l’aimant vers le milieu de la porte', () => {
    const { byId, facing, magnetOf } = built()
    const door = byId('porte-sas')
    expect(door.position.z).toBeCloseTo(ENTRY.doorZ - 0.059)
    expect(door.position.x).toBeCloseTo(ENTRY.doorX - ENTRY.doorWidth / 2 + 0.013)
    expect(facing('porte-sas').z).toBeCloseTo(-1)
    expect(magnetOf('porte-sas').x).toBeCloseTo(0.028)
    const outside = byId('porte-entree')
    expect(outside.position.x).toBeCloseTo(SAS.south - 0.1975)
    expect(outside.position.z).toBeLessThan((SAS.door[0] + SAS.door[1]) / 2)
    expect(facing('porte-entree').x).toBeCloseTo(1)
    expect(magnetOf('porte-entree').z).toBeCloseTo(0.028)
  })
})
