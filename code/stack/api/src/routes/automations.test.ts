import assert from 'node:assert/strict'
import { Router } from 'express'
import { mock, test } from 'node:test'
import { createClaudeAutomations } from '../lib/claudeAutomations.ts'
import type { AcOutdoorService } from '../services/acOutdoorService.ts'
import type { AcScheduleService } from '../services/acScheduleService.ts'
import type { Absence } from '../services/absenceService.ts'
import type { AntiTheft } from '../services/antiTheftService.ts'
import type { CarAbsence } from '../services/carAbsenceService.ts'
import type { Intrusion } from '../services/intrusionService.ts'
import type { Vacation } from '../services/vacationService.ts'
import type { WifiGuard } from '../services/wifiGuardService.ts'
import { call, memoryDoc, routerApp, withServer } from '../testing/helpers.ts'
import { automationsRouter } from './automations.ts'

test('sans clims ni document : 503', async () => {
  await withServer(routerApp(automationsRouter(null, null)), async (url) => {
    assert.equal((await call(`${url}/ac/schedule`)).status, 503)
    assert.equal((await call(`${url}/ac/schedule`, 'PUT', { enabled: true })).status, 503)
    assert.equal((await call(`${url}/ai/automations`)).status, 503)
    assert.equal((await call(`${url}/ai/automations`, 'PUT', { recaps: true })).status, 503)
  })
})

test('la clim du salon selon le dehors : lire, activer ou couper ; sans clim 503 ; corps faux 400 ; erreur 500', async () => {
  await withServer(routerApp(automationsRouter(null, null)), async (url) => {
    assert.equal((await call(`${url}/ac/outdoor-rule`)).status, 503)
    assert.equal((await call(`${url}/ac/outdoor-rule`, 'PUT', { enabled: true })).status, 503)
  })
  const state = { enabled: true, fail: false }
  const outdoor = {
    status: async () => ({ enabled: state.enabled, step: null, outsideTemp: 3 }),
    setEnabled: (enabled: boolean) => {
      if (state.fail) throw new Error('illisible')
      state.enabled = enabled
      return { enabled, step: null }
    },
  } as unknown as AcOutdoorService
  await withServer(routerApp(automationsRouter(null, null, outdoor)), async (url) => {
    assert.deepEqual((await call(`${url}/ac/outdoor-rule`)).body, { enabled: true, step: null, outsideTemp: 3 })
    assert.deepEqual((await call(`${url}/ac/outdoor-rule`, 'PUT', { enabled: false })).body, { enabled: false, step: null })
    assert.equal((await call(`${url}/ac/outdoor-rule`, 'PUT', { enabled: 'non' })).status, 400)
    assert.equal((await call(`${url}/ac/outdoor-rule`, 'PUT')).status, 400)
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/ac/outdoor-rule`, 'PUT', { enabled: true })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('les clims programmées : lire, activer ou couper ; corps faux 400 ; erreur 500', async () => {
  const state = { enabled: true, fail: false }
  const schedule = {
    get: () => ({ enabled: state.enabled }),
    setEnabled: (enabled: boolean) => {
      if (state.fail) throw new Error('illisible')
      state.enabled = enabled
      return { enabled }
    },
  } as unknown as AcScheduleService
  await withServer(routerApp(automationsRouter(schedule, null)), async (url) => {
    assert.deepEqual((await call(`${url}/ac/schedule`)).body, { enabled: true })
    assert.deepEqual((await call(`${url}/ac/schedule`, 'PUT', { enabled: false })).body, { enabled: false })
    assert.equal((await call(`${url}/ac/schedule`, 'PUT', { enabled: 'non' })).status, 400)
    assert.equal((await call(`${url}/ac/schedule`, 'PUT')).status, 400)
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/ac/schedule`, 'PUT', { enabled: true })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('les automatismes de Claude : récaps, alertes et clips vides ; pas avec la clé de Claude', async () => {
  const store = createClaudeAutomations(memoryDoc())
  await withServer(routerApp(automationsRouter(null, store)), async (url) => {
    assert.deepEqual((await call(`${url}/ai/automations`)).body, { recaps: true, alerts: true, emptyClips: true, scan: true })
    assert.deepEqual((await call(`${url}/ai/automations`, 'PUT', { emptyClips: false })).body, { recaps: true, alerts: true, emptyClips: false, scan: true })
    assert.deepEqual((await call(`${url}/ai/automations`, 'PUT', { recaps: false, alerts: false })).body, { recaps: false, alerts: false, emptyClips: false, scan: true })
    for (const bad of [{}, { recaps: 'oui' }, { emptyClips: 1 }, { scan: 'oui' }, { autre: true }]) assert.equal((await call(`${url}/ai/automations`, 'PUT', bad)).status, 400, JSON.stringify(bad))
    assert.equal((await call(`${url}/ai/automations`, 'PUT')).status, 400)
  })
  const broken = { get: () => ({ recaps: true, alerts: true, emptyClips: true, scan: true }), set: () => { throw new Error('illisible') } }
  const log = mock.method(console, 'error', () => undefined)
  try {
    await withServer(routerApp(automationsRouter(null, broken)), async (url) => {
      assert.equal((await call(`${url}/ai/automations`, 'PUT', { recaps: true })).status, 500)
    })
  } finally {
    log.mock.restore()
  }
})

test('PUT /ai/automations avec la clé de Claude : 403', async () => {
  const claudeKey = Router()
  claudeKey.use((_req, res, next) => {
    res.locals.claude = true
    next()
  })
  await withServer(routerApp(claudeKey, automationsRouter(null, createClaudeAutomations(memoryDoc()))), async (url) => {
    assert.equal((await call(`${url}/ai/automations`)).status, 200)
    assert.equal((await call(`${url}/ai/automations`, 'PUT', { recaps: false })).status, 403)
  })
})

test('sans les services, absence, voiture, anti-voleur et vacances répondent 503', async () => {
  await withServer(routerApp(automationsRouter(null, null)), async (url) => {
    for (const path of ['/absence', '/absence/car', '/anti-theft', '/vacation', '/intrusion']) {
      assert.equal((await call(`${url}${path}`)).status, 503, path)
      assert.equal((await call(`${url}${path}`, 'PUT', { enabled: true, away: true, active: true })).status, 503, path)
    }
    assert.equal((await call(`${url}/intrusion/alert`)).status, 503)
  })
})

/** Un service à un interrupteur : `read` le lit, `write` le règle (et peut échouer). */
const toggle = (key: 'enabled' | 'away') => {
  const state = { value: false, fail: false }
  return {
    state,
    read: () => ({ [key]: state.value }),
    write: (value: boolean) => {
      if (state.fail) throw new Error('illisible')
      state.value = value
      return { [key]: value }
    },
  }
}

const checkToggle = async (path: string, key: 'enabled' | 'away', build: (service: ReturnType<typeof toggle>) => Router) => {
  const service = toggle(key)
  await withServer(routerApp(build(service)), async (url) => {
    assert.deepEqual((await call(`${url}${path}`)).body, { [key]: false })
    assert.deepEqual((await call(`${url}${path}`, 'PUT', { [key]: true })).body, { [key]: true })
    assert.equal((await call(`${url}${path}`, 'PUT', { [key]: 'oui' })).status, 400)
    assert.equal((await call(`${url}${path}`, 'PUT')).status, 400)
    service.state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}${path}`, 'PUT', { [key]: false })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
}

test('départ et retour en voiture : lire, activer, corps faux 400, erreur 500', async () => {
  await checkToggle('/absence/car', 'enabled', (service) => automationsRouter(null, null, null, null, null, null, { get: service.read, setEnabled: service.write } as unknown as CarAbsence))
})

test('bloquer les nouveaux appareils : lire, activer, corps faux 400, erreur 500 ; sans box 503', async () => {
  await withServer(routerApp(automationsRouter(null, null)), async (url) => {
    assert.equal((await call(`${url}/box/guest-only`)).status, 503)
    assert.equal((await call(`${url}/box/guest-only`, 'PUT', { enabled: true })).status, 503)
  })
  await checkToggle('/box/guest-only', 'enabled', (service) => automationsRouter(null, null, null, null, null, null, null, null, { get: service.read, setEnabled: service.write } as unknown as WifiGuard))
})

test('l’anti-voleur : lire, activer, corps faux 400, erreur 500', async () => {
  await checkToggle('/anti-theft', 'enabled', (service) => automationsRouter(null, null, null, null, { get: service.read, setEnabled: service.write } as unknown as AntiTheft))
})

test('le mode vacances : lire, activer, corps faux 400, erreur 500', async () => {
  await checkToggle('/vacation', 'enabled', (service) => automationsRouter(null, null, null, { get: service.read, set: async (value: boolean) => service.write(value) } as unknown as Vacation))
})

test('l’absence : lire, partir, corps faux 400, erreur 500', async () => {
  await checkToggle('/absence', 'away', (service) => automationsRouter(null, null, null, null, null, { get: service.read, set: async (value: boolean) => service.write(value) } as unknown as Absence))
})

test('le bouton Intrusion : lire, lancer, arrêter, corps faux 400, erreur 500', async () => {
  const state = { active: false, fail: false }
  const intrusion = {
    get: () => ({ active: state.active, since: null }),
    alert: () => 42,
    start: async () => {
      if (state.fail) throw new Error('pont')
      state.active = true
      return { active: true, since: 1, lights: 2, alarm: null }
    },
    stop: async () => {
      state.active = false
      return { active: false, since: null, lights: 2, alarm: false }
    },
  } as unknown as Intrusion
  await withServer(routerApp(automationsRouter(null, null, null, null, null, null, null, intrusion)), async (url) => {
    assert.deepEqual((await call(`${url}/intrusion`)).body, { active: false, since: null })
    assert.deepEqual((await call(`${url}/intrusion/alert`)).body, { since: 42 })
    assert.equal(((await call(`${url}/intrusion`, 'PUT', { active: true })).body as { lights: number }).lights, 2)
    assert.equal(((await call(`${url}/intrusion`, 'PUT', { active: false })).body as { active: boolean }).active, false)
    assert.equal((await call(`${url}/intrusion`, 'PUT', { active: 'oui' })).status, 400)
    state.fail = true
    assert.equal((await call(`${url}/intrusion`, 'PUT', { active: true })).status, 500)
  })
})
