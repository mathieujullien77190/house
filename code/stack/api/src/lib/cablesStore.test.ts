import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createCablesStore, MAX_CABLES, MAX_COORDINATE, MAX_POINTS, parseCables } from './cablesStore.ts'

const POINTS = [
  [0, 0, 0],
  [0, 0.5, 0],
]

test('des câbles valables : sommets arrondis au millimètre, liste vide permise', () => {
  assert.deepEqual(parseCables([{ id: 'c-1_a', points: [[0.12345, 1, 2.0004], [3, 4, 5]] }]), [{ id: 'c-1_a', points: [[0.123, 1, 2], [3, 4, 5]] }])
  assert.deepEqual(parseCables([]), [])
})

test('200 câbles au plus, de 2 à 2000 sommets, coordonnées de -100 à 100', () => {
  const cable = (id: string) => ({ id, points: POINTS })
  assert.equal(parseCables(Array.from({ length: MAX_CABLES }, (_, i) => cable(`c${i}`)))?.length, MAX_CABLES)
  assert.equal(parseCables(Array.from({ length: MAX_CABLES + 1 }, (_, i) => cable(`c${i}`))), null)
  assert.equal(parseCables([{ id: 'a', points: Array.from({ length: MAX_POINTS }, () => [0, 0, 0]) }])?.[0]?.points.length, MAX_POINTS)
  assert.equal(parseCables([{ id: 'a', points: Array.from({ length: MAX_POINTS + 1 }, () => [0, 0, 0]) }]), null)
  assert.equal(parseCables([{ id: 'a', points: [[0, 0, 0]] }]), null)
  assert.notEqual(parseCables([{ id: 'a', points: [[MAX_COORDINATE, -MAX_COORDINATE, 0], [0, 0, 0]] }]), null)
  assert.equal(parseCables([{ id: 'a', points: [[MAX_COORDINATE + 1, 0, 0], [0, 0, 0]] }]), null)
})

test('des câbles mal formés sont refusés', () => {
  assert.equal(parseCables(null), null)
  assert.equal(parseCables('non'), null)
  assert.equal(parseCables(['x']), null)
  assert.equal(parseCables([null]), null)
  assert.equal(parseCables([{ points: POINTS }]), null)
  assert.equal(parseCables([{ id: 3, points: POINTS }]), null)
  assert.equal(parseCables([{ id: 'mauvais nom', points: POINTS }]), null)
  assert.equal(parseCables([{ id: 'a'.repeat(41), points: POINTS }]), null)
  assert.equal(parseCables([{ id: '', points: POINTS }]), null)
  assert.equal(parseCables([{ id: 'a' }]), null)
  assert.equal(parseCables([{ id: 'a', points: 'non' }]), null)
  assert.equal(parseCables([{ id: 'a', points: [[0, 0], [0, 0]] }]), null)
  assert.equal(parseCables([{ id: 'a', points: [[0, 0, 'x'], [0, 0, 0]] }]), null)
  assert.equal(parseCables([{ id: 'a', points: [[0, 0, NaN], [0, 0, 0]] }]), null)
  assert.equal(parseCables([{ id: 'a', points: [null, [0, 0, 0]] }]), null)
  assert.equal(parseCables([{ id: 'a', points: POINTS }, { id: 'a', points: POINTS }]), null)
})

test('le magasin : rien au départ, écrit puis relu, document illisible = aucun câble', () => {
  const doc = memoryDoc()
  const store = createCablesStore(doc)
  assert.deepEqual(store.get(), [])
  const list = [{ id: 'c1', points: [[0, 0, 0], [0, 0.5, 0]] as [number, number, number][] }]
  assert.deepEqual(store.set(list), list)
  assert.deepEqual(store.get(), list)
  assert.deepEqual(createCablesStore(memoryDoc('pas du json')).get(), [])
  assert.deepEqual(createCablesStore(memoryDoc('{"a":1}')).get(), [])
})
