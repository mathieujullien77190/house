import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createAntiTheft } from './antiTheftService.ts'

test('l’anti-voleur : coupé par défaut, document illisible = coupé, activer puis couper se garde', () => {
  assert.deepEqual(createAntiTheft(memoryDoc()).get(), { enabled: false })
  assert.deepEqual(createAntiTheft(memoryDoc('pas du json')).get(), { enabled: false })
  assert.deepEqual(createAntiTheft(memoryDoc('{"enabled":"oui"}')).get(), { enabled: false })
  const store = memoryDoc()
  const antiTheft = createAntiTheft(store)
  assert.deepEqual(antiTheft.setEnabled(true), { enabled: true })
  assert.equal(store.text(), '{"enabled":true}')
  assert.deepEqual(antiTheft.get(), { enabled: true })
  assert.deepEqual(antiTheft.setEnabled(false), { enabled: false })
  assert.deepEqual(antiTheft.get(), { enabled: false })
})
