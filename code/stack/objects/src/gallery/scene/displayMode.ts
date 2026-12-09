import * as THREE from 'three'

/** L'affichage des objets : avec leurs matières, sans texture (un gris mat), ou en fil de fer. */
export type DisplayMode = 'textured' | 'plain' | 'wire'

export const DISPLAY_MODES: { value: DisplayMode; label: string }[] = [
  { value: 'textured', label: 'Avec textures' },
  { value: 'plain', label: 'Sans texture' },
  { value: 'wire', label: 'Fil de fer' },
]

const replacement = (mode: Exclude<DisplayMode, 'textured'>, source: THREE.Material): THREE.Material => {
  if (mode === 'wire') return new THREE.MeshBasicMaterial({ color: 0x5b7ea8, wireframe: true })
  const flat = (source as THREE.MeshStandardMaterial).flatShading === true
  return new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.85, side: source.side, flatShading: flat })
}

/**
 * Habille un objet selon l'affichage : ses maillages reçoivent d'autres matières ; celles d'origine, que la maison partage, ne sont jamais modifiées.
 */
export const applyMode = (root: THREE.Object3D, mode: DisplayMode): void => {
  if (mode === 'textured') return
  const made = new Map<THREE.Material, THREE.Material>()
  const dress = (source: THREE.Material): THREE.Material => {
    let material = made.get(source)
    if (!material) made.set(source, (material = replacement(mode, source)))
    return material
  }
  root.traverse((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    if (Array.isArray(mesh.material)) {
      // Une seule matière pour tout le maillage : ses groupes de faces ne servent plus.
      mesh.geometry = mesh.geometry.clone()
      mesh.geometry.clearGroups()
      mesh.material = dress(mesh.material[0])
    } else mesh.material = dress(mesh.material)
    // La teinte propre à chaque copie d'un lot colorerait le gris.
    const batch = mesh as THREE.InstancedMesh
    if (batch.isInstancedMesh) batch.instanceColor = null
  })
}
