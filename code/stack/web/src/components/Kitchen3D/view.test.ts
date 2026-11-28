import * as THREE from 'three'
import { parseView, viewReadout } from './view'

describe('viewReadout', () => {
  it('décrit la position, la cible, le cap, l’inclinaison, le champ et l’image', () => {
    const camera = new THREE.PerspectiveCamera(35)
    camera.position.set(0, 10, 0)
    const text = viewReadout(camera, new THREE.Vector3(10, 0, 0), { width: 800, height: 400 })
    const [position, target, heading] = text.split('\n')
    expect(position).toContain('x 0.00  y 10.00  z 0.00')
    expect(target).toContain('x 10.00  y 0.00  z 0.00')
    expect(target).toContain('distance 14.14 m')
    expect(heading).toContain('cap 0.0°')
    expect(heading).toContain('inclinaison 45.0°')
    expect(heading).toContain('champ 35.0°')
    expect(heading).toContain('image 800 × 400')
  })
  it('le cap se compte depuis le nord, dans le sens horaire (l’est est à 90°)', () => {
    const camera = new THREE.PerspectiveCamera(35)
    expect(viewReadout(camera, new THREE.Vector3(0, 0, 5), { width: 1, height: 1 })).toContain('cap 90.0°')
    expect(viewReadout(camera, new THREE.Vector3(0, 0, -5), { width: 1, height: 1 })).toContain('cap 270.0°')
  })
  it('une cible sur la caméra : distance et inclinaison nulles', () => {
    const camera = new THREE.PerspectiveCamera(35)
    expect(viewReadout(camera, new THREE.Vector3(), { width: 1, height: 1 })).toContain('inclinaison 0.0°')
  })
})

describe('parseView', () => {
  it('relit ce que viewReadout écrit, champ compris', () => {
    const camera = new THREE.PerspectiveCamera(42)
    camera.position.set(1.5, -2, 3)
    const text = viewReadout(camera, new THREE.Vector3(4, 5.25, -6), { width: 10, height: 10 })
    expect(parseView(text)).toEqual({ position: [1.5, -2, 3], target: [4, 5.25, -6], fov: 42 })
  })
  it('le champ est facultatif', () => {
    expect(parseView('position x 1 y 2 z 3\ncible x 4 y 5 z 6')).toEqual({ position: [1, 2, 3], target: [4, 5, 6], fov: null })
  })
  it('sans position ou sans cible : null', () => {
    expect(parseView('cible x 4 y 5 z 6')).toBeNull()
    expect(parseView('position x 1 y 2 z 3')).toBeNull()
    expect(parseView('rien')).toBeNull()
  })
})
