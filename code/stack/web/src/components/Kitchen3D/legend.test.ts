import * as THREE from 'three'
import { LEGEND_LABEL_CLASS, LEGEND_LAYER_CLASS } from './constants'
import { createLegend, named, plantAt } from './legend'

/** Une scène : une plante nommée (une boîte de 2 m de haut), des touffes nommées à un point, une plante derrière la caméra, une hors du cadre. */
const stage = () => {
  const host = document.createElement('div')
  Object.defineProperty(host, 'clientWidth', { value: 200 })
  Object.defineProperty(host, 'clientHeight', { value: 100 })
  const root = new THREE.Group()
  const rose = new THREE.Group()
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 2, 1))
  mesh.position.set(0, 1, 0)
  rose.add(mesh)
  root.add(named(rose, 'Rosier'))
  const bed = new THREE.Group()
  root.add(bed)
  plantAt(bed, 'Salades', new THREE.Vector3(1, 0, 0))
  plantAt(bed, 'Derrière', new THREE.Vector3(0, 0, 20))
  plantAt(bed, 'Loin', new THREE.Vector3(100, 0, 0))
  const camera = new THREE.PerspectiveCamera(60, 2, 0.1, 100)
  camera.position.set(0, 1, 10)
  camera.lookAt(0, 1, 0)
  camera.updateMatrixWorld(true)
  return { host, root, camera, legend: createLegend(host, root, camera) }
}

/** Les étiquettes : les enfants du calque, chacune avec sa classe. */
const labels = (host: HTMLElement): HTMLDivElement[] => [...(host.firstElementChild?.children ?? [])].filter((label): label is HTMLDivElement => label.className === LEGEND_LABEL_CLASS)

describe('named et plantAt', () => {
  test('named ajoute un repère vide qui porte le nom et demande la boîte de la plante', () => {
    const group = named(new THREE.Group(), 'Buis')
    expect(group.children).toHaveLength(1)
    expect(group.children[0].userData).toEqual({ plant: 'Buis', plantBox: true })
  })

  test('plantAt pose un repère nommé au point donné', () => {
    const group = new THREE.Group()
    plantAt(group, 'Concombres', new THREE.Vector3(1, 2, 3))
    expect(group.children[0].userData).toEqual({ plant: 'Concombres' })
    expect(group.children[0].position.toArray()).toEqual([1, 2, 3])
  })
})

describe('createLegend', () => {
  test('rien n’est créé tant que la légende n’est pas demandée', () => {
    const { host, legend } = stage()
    legend.update()
    legend.show(false)
    expect(host.children).toHaveLength(0)
    legend.dispose()
  })

  test('montrée : une étiquette par plante, placée au-dessus d’elle, cachée derrière la caméra ou hors du cadre', () => {
    const { host, legend } = stage()
    legend.show(true)
    const layer = host.firstElementChild as HTMLDivElement
    expect(layer.className).toBe(LEGEND_LAYER_CLASS)
    const [rose, salads, behind, far] = labels(host)
    expect([rose, salads, behind, far].map((label) => label.textContent)).toEqual(['Rosier', 'Salades', 'Derrière', 'Loin'])
    // le rosier : au centre en largeur, son haut (2 m) au-dessus du milieu de l'image
    expect(rose.style.display).toBe('')
    const [, x, y] = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(rose.style.transform) ?? []
    expect(Number(x)).toBeCloseTo(100)
    expect(Number(y)).toBeLessThan(50)
    expect(salads.style.display).toBe('')
    expect(behind.style.display).toBe('none')
    expect(far.style.display).toBe('none')
  })

  test('cachée puis remontrée : le calque reste le même ; dispose le retire', () => {
    const { host, camera, legend } = stage()
    legend.show(true)
    legend.show(false)
    const layer = host.firstElementChild as HTMLDivElement
    expect(layer.style.display).toBe('none')
    // cachée : update ne replace rien
    camera.position.set(0, 1, -10)
    camera.lookAt(0, 1, 0)
    camera.updateMatrixWorld(true)
    const before = labels(host)[0].style.transform
    legend.update()
    expect(labels(host)[0].style.transform).toBe(before)
    legend.show(true)
    expect(host.children).toHaveLength(1)
    expect(layer.style.display).toBe('')
    legend.dispose()
    expect(host.children).toHaveLength(0)
  })

  test('une plante nommée sans parent prend sa propre place ; un dispose sans légende ne fait rien', () => {
    const host = document.createElement('div')
    const root = new THREE.Group()
    root.userData.plant = 'Seule'
    root.userData.plantBox = true
    const legend = createLegend(host, root, new THREE.PerspectiveCamera())
    legend.dispose()
    legend.show(true)
    expect(labels(host).map((label) => label.textContent)).toEqual(['Seule'])
  })
})
