import * as THREE from 'three'
import { SPOTLIGHT } from './constants'
import { OUTDOOR } from './layers'
import { createSpotlights } from './spotlights'

const setup = () => {
  const root = new THREE.Group()
  const camera = new THREE.Group()
  camera.userData.camera = 'pommier'
  root.add(camera)
  return { camera, apply: createSpotlights(root) }
}

describe('createSpotlights', () => {
  it('éteint ou inconnu avant tout allumage : rien n’est créé', () => {
    const { camera, apply } = setup()
    apply({ pommier: false })
    apply({ pommier: null })
    expect(camera.children).toHaveLength(0)
  })

  it('allumé : un disque sous l’objectif, que ni le clic ni la vue Matrix ne prennent, et une lumière sur le jardin', () => {
    const { camera, apply } = setup()
    apply({ pommier: true })
    expect(camera.children).toHaveLength(1)
    const [glow, light, target] = camera.children[0].children as [THREE.Mesh, THREE.SpotLight, THREE.Object3D]
    expect((glow.material as THREE.MeshBasicMaterial).color.getHex()).toBe(SPOTLIGHT.halo.color)
    expect(glow.userData.spotlight).toBe(true)
    const hits: THREE.Intersection[] = []
    glow.raycast(new THREE.Raycaster(), hits)
    expect(hits).toHaveLength(0)
    expect(light.isSpotLight).toBe(true)
    expect(light.intensity).toBe(SPOTLIGHT.intensity)
    expect(light.layers.mask).toBe(1 << OUTDOOR)
    expect(light.target).toBe(target)
  })

  it('puis seulement montré ou caché, sans en créer un second', () => {
    const { camera, apply } = setup()
    apply({ pommier: true })
    apply({ pommier: false })
    expect(camera.children[0].visible).toBe(false)
    apply({ pommier: null })
    expect(camera.children[0].visible).toBe(false)
    apply({ pommier: true })
    expect(camera.children).toHaveLength(1)
    expect(camera.children[0].visible).toBe(true)
  })

  it('une caméra sans modèle dans la scène est ignorée', () => {
    const { camera, apply } = setup()
    apply({ potager: true })
    expect(camera.children).toHaveLength(0)
  })
})
