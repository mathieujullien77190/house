import * as THREE from 'three'

/** L'affichage des objets : avec leurs matières, sans texture (un gris mat), en fil de fer, ou comme en vue Matrix de la maison. */
export type DisplayMode = 'textured' | 'plain' | 'wire' | 'matrix'

export const DISPLAY_MODES: { value: DisplayMode; label: string }[] = [
  { value: 'textured', label: 'Avec textures' },
  { value: 'plain', label: 'Sans texture' },
  { value: 'wire', label: 'Fil de fer' },
  { value: 'matrix', label: 'Matrix' },
]

/** Le fond de la vue Matrix. */
export const MATRIX_BACKGROUND = '#05070a'

/**
 * La vue Matrix de la maison : arêtes vertes sur fond noir ; `device` (un appareil connecté) : en blanc plein.
 */
const matrix = (root: THREE.Object3D, device: boolean): void => {
  const fill = new THREE.MeshBasicMaterial({ color: device ? 0xffffff : 0x05070a, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })
  const line = new THREE.LineBasicMaterial({ color: device ? 0x6b737d : 0x2fd45a })
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh)
  })
  for (const mesh of meshes) {
    if (Array.isArray(mesh.material)) {
      mesh.geometry = mesh.geometry.clone()
      mesh.geometry.clearGroups()
    }
    mesh.material = fill
    const batch = mesh as THREE.InstancedMesh
    // Un lot de copies n'a pas d'arêtes : il reste plein, à sa teinte.
    if (batch.isInstancedMesh) batch.instanceColor = null
    else mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 30), line))
  }
}

const replacement = (mode: 'plain' | 'wire', source: THREE.Material): THREE.Material => {
  if (mode === 'wire') return new THREE.MeshBasicMaterial({ color: 0x5b7ea8, wireframe: true })
  const flat = (source as THREE.MeshStandardMaterial).flatShading === true
  return new THREE.MeshStandardMaterial({ color: 0xcfd2d6, roughness: 0.85, side: source.side, flatShading: flat })
}

/**
 * Habille un objet selon l'affichage : ses maillages reçoivent d'autres matières ; celles d'origine, que la maison partage, ne sont jamais modifiées.
 */
export const applyMode = (root: THREE.Object3D, mode: DisplayMode, device = false): void => {
  if (mode === 'textured') return
  if (mode === 'matrix') return matrix(root, device)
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
