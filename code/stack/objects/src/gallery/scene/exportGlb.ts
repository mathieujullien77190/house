import * as THREE from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Entry, Values } from '../catalog/types'
import { applyMode, type DisplayMode } from './displayMode'

const meshesIn = (root: THREE.Object3D): THREE.Mesh[] => {
  const meshes: THREE.Mesh[] = []
  root.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) meshes.push(object as THREE.Mesh)
  })
  return meshes
}

/** La géométrie de toutes les copies d'un lot (`InstancedMesh`), fondues ; leurs teintes deviennent des couleurs de sommets. */
const fusedCopies = (batch: THREE.InstancedMesh): THREE.BufferGeometry => {
  const matrix = new THREE.Matrix4()
  const tint = new THREE.Color()
  const copies = Array.from({ length: batch.count }, (_, index) => {
    const copy = batch.geometry.clone()
    batch.getMatrixAt(index, matrix)
    copy.applyMatrix4(matrix)
    if (batch.instanceColor) {
      batch.getColorAt(index, tint)
      const count = copy.getAttribute('position').count
      const colors = new Float32Array(count * 3)
      for (let vertex = 0; vertex < count; vertex += 1) tint.toArray(colors, vertex * 3)
      copy.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    }
    return copy
  })
  return mergeGeometries(copies)
}

/** Remplace chaque lot par un maillage ordinaire, que tous les logiciels savent lire. */
export const bakeInstances = (root: THREE.Object3D): void => {
  for (const batch of meshesIn(root) as THREE.InstancedMesh[]) {
    if (!batch.isInstancedMesh) continue
    const parent = batch.parent!
    parent.remove(batch)
    if (batch.count === 0) continue
    let material = batch.material as THREE.Material
    if (batch.instanceColor) material = Object.assign(material.clone(), { vertexColors: true })
    const mesh = new THREE.Mesh(fusedCopies(batch), material)
    mesh.name = batch.name
    mesh.userData = { ...batch.userData }
    mesh.position.copy(batch.position)
    mesh.quaternion.copy(batch.quaternion)
    mesh.scale.copy(batch.scale)
    parent.add(mesh)
  }
}

/** Les arêtes des faces, pour un fichier en fil de fer : glTF les lit comme des segments. */
export const edgesOnly = (root: THREE.Object3D): void => {
  for (const mesh of meshesIn(root)) {
    const geometry = mesh.geometry.clone()
    const { index } = geometry
    const count = index ? index.count : geometry.getAttribute('position').count
    const at = (corner: number): number => (index ? index.getX(corner) : corner)
    const seen = new Set<string>()
    const edges: number[] = []
    for (let face = 0; face + 2 < count; face += 3) {
      for (const [one, two] of [[0, 1], [1, 2], [2, 0]]) {
        const [a, b] = [at(face + one), at(face + two)]
        const key = a < b ? `${a},${b}` : `${b},${a}`
        if (seen.has(key)) continue
        seen.add(key)
        edges.push(a, b)
      }
    }
    geometry.setIndex(edges)
    mesh.geometry = geometry
  }
}

/** Le fichier .glb d'un objet avec les réglages et l'affichage choisis, ses animations comprises. Un exemplaire neuf est construit : celui de l'écran n'est pas touché. */
export const exportGlb = async (entry: Entry, values: Values, mode: DisplayMode): Promise<ArrayBuffer> => {
  const { object, clips } = entry.build(values)
  const animations = clips?.() ?? []
  const root = new THREE.Group()
  root.name = entry.name
  root.add(object)
  bakeInstances(root)
  applyMode(root, mode)
  if (mode === 'wire') edgesOnly(root)
  return (await new GLTFExporter().parseAsync(root, { binary: true, animations })) as ArrayBuffer
}

/** Fait télécharger un fichier .glb. */
export const download = (name: string, data: ArrayBuffer): void => {
  const url = URL.createObjectURL(new Blob([data], { type: 'model/gltf-binary' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}
