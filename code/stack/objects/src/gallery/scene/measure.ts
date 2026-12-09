import * as THREE from 'three'

/** La boîte de ce qui se voit d'un objet : les sommets de ses maillages montrés (à leur pose du moment) et les copies de ses lots. */
export const boxOf = (root: THREE.Object3D): THREE.Box3 => {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3()
  const point = new THREE.Vector3()
  root.traverseVisible((object) => {
    const mesh = object as THREE.Mesh
    if (!mesh.isMesh) return
    const batch = mesh as THREE.InstancedMesh
    if (batch.isInstancedMesh) {
      batch.computeBoundingBox()
      if (batch.count > 0) box.union(batch.boundingBox!.clone().applyMatrix4(batch.matrixWorld))
      return
    }
    const count = mesh.geometry.getAttribute('position').count
    for (let vertex = 0; vertex < count; vertex += 1) box.expandByPoint(mesh.getVertexPosition(vertex, point).applyMatrix4(mesh.matrixWorld))
  })
  return box
}
