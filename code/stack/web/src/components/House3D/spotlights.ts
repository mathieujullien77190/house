import * as THREE from 'three'
import { SPOTLIGHT } from './constants'
import { OUTDOOR } from './layers'

/**
 * Le projecteur des caméras qui en ont un (`/spotlights`) : allumé, un disque clair sous l'objectif du modèle marqué `userData.camera` et une lumière qui
 * éclaire le jardin (couche du dehors). Créés à la première fois qu'un projecteur est allumé, puis seulement montrés ou cachés.
 * Commandé depuis l'onglet Lumière : ici, on ne fait que le montrer.
 */
export const createSpotlights = (root: THREE.Object3D): ((states: Record<string, boolean | null>) => void) => {
  const rigs = new Map<string, THREE.Object3D>()
  const rigOf = (name: string): THREE.Object3D | null => {
    const known = rigs.get(name)
    if (known) return known
    let camera: THREE.Object3D | null = null
    root.traverse((object) => {
      if (object.userData.camera === name) camera = object
    })
    if (!camera) return null
    const rig = new THREE.Group()
    // Le disque : sous la face de la caméra, tourné comme elle.
    const glow = new THREE.Mesh(new THREE.CircleGeometry(SPOTLIGHT.halo.radius, 20), new THREE.MeshBasicMaterial({ color: SPOTLIGHT.halo.color }))
    glow.position.set(0, -0.045, 0.207)
    glow.userData.spotlight = true
    glow.raycast = () => undefined
    const light = new THREE.SpotLight(SPOTLIGHT.color, SPOTLIGHT.intensity, SPOTLIGHT.distance, SPOTLIGHT.angle, 0.6, 2)
    light.position.set(0, -0.045, 0.21)
    light.target.position.set(0, -0.045, 5)
    light.layers.set(OUTDOOR)
    rig.add(glow, light, light.target)
    ;(camera as THREE.Object3D).add(rig)
    rigs.set(name, rig)
    return rig
  }
  return (states) => {
    for (const [name, on] of Object.entries(states)) {
      // Jamais allumé : rien à créer.
      const rig = on === true ? rigOf(name) : (rigs.get(name) ?? null)
      if (rig) rig.visible = on === true
    }
  }
}
