import type * as THREE from 'three'
import { slattedBed } from './bedroom'
import { bedroomMaterials } from './materials'
import { stubCanvasContext } from '../test/canvas'

describe('slattedBed', () => {
  it('sans couleur choisie, la couette et les oreillers sont de la matière bordeaux donnée', () => {
    stubCanvasContext(null)
    const m = bedroomMaterials()
    expect(slattedBed(m).children.filter((child) => (child as THREE.Mesh).material === m.burgundy)).toHaveLength(6)
  })
})
