import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Flock, LiveBird } from '@/components/House3D/garden/birds'
import { createBirdFollow } from './birdFollow'

const birdAt = (kind: LiveBird['kind'], x: number, z = 0): LiveBird => ({ kind, group: new THREE.Group(), position: new THREE.Vector3(x, 0, z), update: vi.fn() })

/** La caméra à 5 m devant l'origine, sur une vue de 1000 px de côté placée en (10, 20). */
const stage = (birds: LiveBird[]) => {
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 100)
  camera.position.set(0, 0, 5)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld(true)
  const controls = { target: new THREE.Vector3(), update: vi.fn() } as unknown as OrbitControls
  const canvas = document.createElement('canvas')
  vi.spyOn(canvas, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20, width: 1000, height: 1000 } as DOMRect)
  const flock: Flock = { group: new THREE.Group(), birds, update: vi.fn(), show: vi.fn() }
  const invalidate = vi.fn()
  const follow = createBirdFollow({ camera, controls, canvas, flock, invalidate })
  /** Le point de l'écran où se voit un point de la scène. */
  const seen = (point: THREE.Vector3): [number, number] => {
    camera.updateMatrixWorld(true)
    const at = point.clone().project(camera)
    return [10 + ((at.x + 1) / 2) * 1000, 20 + ((1 - at.y) / 2) * 1000]
  }
  /** Le milieu du corps d'un animal de cette longueur. */
  const middle = (bird: LiveBird, length: number) => bird.position.clone().setY(bird.position.y + length * 0.35)
  return { camera, controls, flock, follow, invalidate, seen, middle }
}

describe('createBirdFollow : ce qui est sous le pointeur', () => {
  it('le corps entier d’un animal, au moins 40 px autour d’un petit', () => {
    const sparrow = birdAt('sparrow', 0)
    const { follow, seen, middle } = stage([sparrow])
    const [x, y] = seen(middle(sparrow, 0.15))
    expect(follow.under(x, y)).toBe(true)
    expect(follow.under(x + 38, y)).toBe(true)
    expect(follow.under(x + 42, y)).toBe(false)
  })

  it('un grand animal a une cible à sa taille', () => {
    const fox = birdAt('fox', 0)
    const { follow, seen, middle } = stage([fox])
    const [x, y] = seen(middle(fox, 0.85))
    expect(follow.under(x + 100, y)).toBe(true)
    expect(follow.under(x + 160, y)).toBe(false)
  })

  it('aucun quand ils sont cachés, ni derrière l’œil', () => {
    const behind = birdAt('sparrow', 0, 300)
    const shown = birdAt('sparrow', 0)
    const { follow, flock, seen, middle } = stage([behind])
    expect(follow.under(...seen(middle(behind, 0.15)))).toBe(false)
    flock.birds.push(shown)
    flock.group.visible = false
    expect(follow.under(...seen(middle(shown, 0.15)))).toBe(false)
  })
})

describe('createBirdFollow : le suivi', () => {
  it('un clic amène la vue à 1,50 m et la fait suivre ; un second clic sur lui le lâche, le pivot à sa distance d’avant', () => {
    const sparrow = birdAt('sparrow', 0.5)
    const { follow, camera, controls, invalidate, seen, middle } = stage([sparrow])
    follow.step()
    expect(camera.position.toArray()).toEqual([0, 0, 5])
    follow.under(...seen(middle(sparrow, 0.15)))
    follow.click(true)
    expect(controls.target.toArray()).toEqual([0.5, 0, 0])
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(1.5)
    expect(invalidate).toHaveBeenCalledTimes(1)
    sparrow.position.set(2, 1, 0)
    follow.step()
    expect(controls.target.toArray()).toEqual([2, 1, 0])
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(1.5)
    camera.lookAt(controls.target)
    follow.under(...seen(middle(sparrow, 0.15)))
    follow.click(true)
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(5)
    const kept = controls.target.clone()
    sparrow.position.x = 9
    follow.step()
    expect(controls.target.toArray()).toEqual(kept.toArray())
  })

  it('un clic sur un autre passe à lui (le renard : trois longueurs) en gardant la distance du début ; un clic ailleurs lâche', () => {
    const sparrow = birdAt('sparrow', -1)
    const fox = birdAt('fox', 1)
    const { follow, camera, controls, seen, middle } = stage([sparrow, fox])
    follow.under(...seen(middle(sparrow, 0.15)))
    follow.click(true)
    camera.lookAt(controls.target)
    expect(follow.under(...seen(middle(fox, 0.85)))).toBe(true)
    follow.click(true)
    expect(controls.target.toArray()).toEqual([1, 0, 0])
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(2.55)
    follow.click(false)
    expect(camera.position.distanceTo(controls.target)).toBeCloseTo(5)
  })

  it('un clic dans le vide sans rien suivre ne bouge rien ; `release` non plus', () => {
    const { follow, controls, invalidate } = stage([])
    follow.click(false)
    follow.release()
    expect(controls.update).not.toHaveBeenCalled()
    expect(invalidate).toHaveBeenCalledTimes(1)
  })
})
