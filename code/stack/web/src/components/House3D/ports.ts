import * as THREE from 'three'

/** Un voyant de port allumé (le switch alimente la caméra : vert) et éteint (sombre). */
export const PORT_ON = 0x35d06a
export const PORT_OFF = 0x1c2a1e
/** Les ports d'un switch PoE (ES208GP : huit). */
export const PORTS_PER_SWITCH = 8

/** Les voyants de port des deux switchs PoE de la bibliothèque. */
export interface PortLights {
  /** L'état des ports connus, par `<switch>:<port>` (`1:3`) : vrai alimenté (voyant vert), faux éteint (sombre). Un port sans état (sans caméra, ou pas encore lu) est éteint. */
  apply: (ports: Record<string, boolean>) => void
}

/**
 * Les voyants de port d'un switch : une seule `InstancedMesh` de huit petits pavés (un matériau pour tous, la couleur est par instance), marquée `userData.portSwitch` (1 ou 2). Leur couleur
 * suit l'état réel du port d'après le switch (`/poe` : le PoE alimente la caméra) : `createPortLights`.
 */
export const portLightsOf = (sw: number, place: (port: number) => THREE.Vector3, material: THREE.Material): THREE.InstancedMesh => {
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.003, 0.005, 0.008), material, PORTS_PER_SWITCH)
  const dummy = new THREE.Object3D()
  for (let port = 0; port < PORTS_PER_SWITCH; port += 1) {
    dummy.position.copy(place(port))
    dummy.updateMatrix()
    mesh.setMatrixAt(port, dummy.matrix)
    mesh.setColorAt(port, new THREE.Color(PORT_OFF))
  }
  mesh.userData.portSwitch = sw
  return mesh
}

export const createPortLights = (root: THREE.Object3D): PortLights => {
  const switches: { sw: number; mesh: THREE.InstancedMesh }[] = []
  root.traverse((object) => {
    if (typeof object.userData.portSwitch === 'number') switches.push({ sw: object.userData.portSwitch, mesh: object as THREE.InstancedMesh })
  })
  const color = new THREE.Color()
  return {
    apply: (ports) => {
      for (const { sw, mesh } of switches) {
        for (let port = 0; port < PORTS_PER_SWITCH; port += 1) mesh.setColorAt(port, color.set(ports[`${sw}:${port + 1}`] === true ? PORT_ON : PORT_OFF))
        // Les voyants viennent de `portLightsOf` : ils ont leur couleur par instance.
        ;(mesh.instanceColor as THREE.InstancedBufferAttribute).needsUpdate = true
      }
    },
  }
}
