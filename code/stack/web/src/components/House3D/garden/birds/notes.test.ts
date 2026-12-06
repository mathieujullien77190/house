import * as THREE from 'three'
import { fakeContext2d, stubCanvasContext } from '@/test/canvas'

/** Les notes d'un module neuf (ses signes ne sont dessinés qu'une fois). */
const fresh = async () => {
  vi.resetModules()
  return (await import('./notes')).createNotes
}

const visibleIn = (group: THREE.Group) => (group.children as THREE.Sprite[]).filter((note) => note.visible)

describe('createNotes : les notes du chant', () => {
  it('montent du bec pendant le chant, et rien quand il se tait', async () => {
    const context = fakeContext2d()
    const spy = stubCanvasContext(context)
    const createNotes = await fresh()
    const group = new THREE.Group()
    const update = createNotes(group)
    createNotes(new THREE.Group())
    expect(spy).toHaveBeenCalledTimes(2)
    expect(context.fillText.mock.calls.map((call) => call[0])).toEqual(['♪', '♫'])
    expect(group.children).toHaveLength(5)
    const from = new THREE.Vector3(0, 1, 0)
    update(0, from, 0, 0.1)
    expect(visibleIn(group)).toHaveLength(0)
    update(1.5, from, 0, 0.1)
    const notes = visibleIn(group)
    expect(notes.length).toBeGreaterThan(1)
    expect(notes.every((note) => note.position.y > 1 && note.material.map !== null)).toBe(true)
    // Entre deux phrases, le bec est fermé : il n'en part plus.
    update(3.15, from, 0, 0.1)
    expect(visibleIn(group).length).toBeLessThan(5)
  })

  it('sans contexte 2D : pas de note', async () => {
    const spy = stubCanvasContext(null)
    const createNotes = await fresh()
    const group = new THREE.Group()
    createNotes(group)(1.5, new THREE.Vector3(), 0, 0.1)
    createNotes(new THREE.Group())
    expect(visibleIn(group)).toHaveLength(0)
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
