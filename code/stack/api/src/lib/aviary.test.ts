import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isAviary } from './aviary.ts'

test('la volière : « perruche » ou « volière » (accents et casse libres), rien d’autre', () => {
  assert.equal(isAviary('Lampe perruches'), true)
  assert.equal(isAviary('VOLIÈRE'), true)
  assert.equal(isAviary('voliere fond'), true)
  assert.equal(isAviary('Cuisine'), false)
  assert.equal(isAviary(''), false)
})
