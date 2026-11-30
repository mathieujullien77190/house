import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLiveViewers } from './liveViewersService.ts'

test('les directs ouverts se comptent par caméra ; la fermeture du dernier est notée, une seconde fermeture ne compte pas', () => {
  let now = 1000
  const viewers = createLiveViewers(() => now)
  assert.equal(viewers.count('pommier'), 0)
  assert.equal(viewers.lastLeft('pommier'), null)
  const first = viewers.open('pommier')
  const second = viewers.open('pommier')
  viewers.open('portail')
  assert.equal(viewers.count('pommier'), 2)
  assert.equal(viewers.count('portail'), 1)
  now = 2000
  first()
  first()
  assert.equal(viewers.count('pommier'), 1)
  assert.equal(viewers.lastLeft('pommier'), 2000)
  now = 3000
  second()
  assert.equal(viewers.count('pommier'), 0)
  assert.equal(viewers.lastLeft('pommier'), 3000)
  assert.equal(viewers.lastLeft('portail'), null)
})

test('sans horloge donnée : l’heure de la machine', () => {
  const viewers = createLiveViewers()
  const before = Date.now()
  viewers.open('pommier')()
  assert.ok((viewers.lastLeft('pommier') ?? 0) >= before)
})
