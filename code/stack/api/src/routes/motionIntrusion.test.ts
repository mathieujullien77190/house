import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MotionIntrusion } from '../services/motionIntrusionService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { motionIntrusionRouter } from './motionIntrusion.ts'

test('sans service : 503', async () => {
  await withServer(routerApp(motionIntrusionRouter(null)), async (url) => {
    assert.equal((await call(`${url}/intrusion/detection`)).status, 503)
    assert.equal((await call(`${url}/intrusion/detection`, 'PUT', { enabled: true })).status, 503)
  })
})

test('lire, régler (400 pour un corps faux, 500 si l’écriture échoue)', async () => {
  let enabled = false
  const detection = {
    get: () => ({ enabled }),
    setEnabled: (value: boolean) => {
      if (value && enabled) throw new Error('disque')
      enabled = value
      return { enabled }
    },
  } as unknown as MotionIntrusion
  await withServer(routerApp(motionIntrusionRouter(detection)), async (url) => {
    assert.deepEqual((await call(`${url}/intrusion/detection`)).body, { enabled: false })
    assert.deepEqual((await call(`${url}/intrusion/detection`, 'PUT', { enabled: true })).body, { enabled: true })
    assert.equal((await call(`${url}/intrusion/detection`, 'PUT', { enabled: 'oui' })).status, 400)
    assert.equal((await call(`${url}/intrusion/detection`, 'PUT', { enabled: true })).status, 500)
  })
})
