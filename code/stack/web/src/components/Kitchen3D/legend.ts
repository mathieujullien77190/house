import * as THREE from 'three'
import { LEGEND_LABEL_CLASS, LEGEND_LAYER_CLASS } from './constants'

/**
 * La légende des plantes : chaque plante de la scène porte un repère (un objet vide marqué `userData.plant`, son nom). Le repère n'a pas
 * de maillage : il ne gêne pas la fusion des maillages (`merge.ts` ne regarde que les parents d'un maillage).
 */

/** Nomme une plante (un groupe) : son étiquette se pose au-dessus de sa boîte englobante. */
export const named = <T extends THREE.Object3D>(object: T, name: string): T => {
  const marker = new THREE.Object3D()
  marker.userData.plant = name
  marker.userData.plantBox = true
  object.add(marker)
  return object
}

/** Nomme des plantes qui n'ont pas de groupe à elles (des touffes semées dans un bac) : l'étiquette se pose à `at` (repère du groupe). */
export const plantAt = (group: THREE.Object3D, name: string, at: THREE.Vector3): void => {
  const marker = new THREE.Object3D()
  marker.userData.plant = name
  marker.position.copy(at)
  group.add(marker)
}

export interface Legend {
  /** Montre ou cache les étiquettes (elles sont créées à la première demande). */
  show: (on: boolean) => void
  /** Replace les étiquettes d'après la caméra (après chaque image). */
  update: () => void
  dispose: () => void
}

/**
 * Les étiquettes, en HTML, dans un calque posé sur la scène (`host`) : une par repère, blanche à bord noir, le nom en noir, posée juste
 * au-dessus de sa plante ; cachée quand la plante est derrière la caméra ou hors du cadre.
 */
export const createLegend = (host: HTMLElement, root: THREE.Object3D, camera: THREE.Camera): Legend => {
  let shown = false
  let layer: HTMLDivElement | null = null
  const entries: { at: THREE.Vector3; label: HTMLDivElement }[] = []
  const point = new THREE.Vector3()
  const build = (): HTMLDivElement => {
    const made = document.createElement('div')
    made.className = LEGEND_LAYER_CLASS
    root.updateMatrixWorld(true)
    root.traverse((object) => {
      const name = object.userData.plant as string | undefined
      if (!name) return
      let at = object.getWorldPosition(new THREE.Vector3())
      if (object.userData.plantBox === true && object.parent) {
        const box = new THREE.Box3().setFromObject(object.parent)
        at = new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y, (box.min.z + box.max.z) / 2)
      }
      const label = document.createElement('div')
      label.className = LEGEND_LABEL_CLASS
      label.textContent = name
      made.appendChild(label)
      entries.push({ at, label })
    })
    host.appendChild(made)
    return made
  }
  const update = (): void => {
    if (!shown) return
    const [width, height] = [host.clientWidth, host.clientHeight]
    for (const { at, label } of entries) {
      point.copy(at).project(camera)
      const inside = point.z < 1 && Math.abs(point.x) <= 1.05 && Math.abs(point.y) <= 1.05
      label.style.display = inside ? '' : 'none'
      if (inside) label.style.transform = `translate(${((point.x + 1) / 2) * width}px, ${((1 - point.y) / 2) * height}px) translate(-50%, -100%)`
    }
  }
  return {
    show: (on) => {
      shown = on
      if (on && !layer) layer = build()
      if (layer) layer.style.display = on ? '' : 'none'
      update()
    },
    update,
    dispose: () => layer?.remove(),
  }
}
