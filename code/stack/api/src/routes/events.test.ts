import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { Router } from 'express'
import type { BackupFiles } from '../lib/backupFiles.ts'
import type { EventsQuery, EventsService } from '../services/eventsService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { eventsRouter } from './events.ts'

/** Comme `claudeKey` : l'en-tête `x-claude` marque une requête du service du mini PC. */
const CLAUDE = { 'x-claude': '1' }
const claudeMark = () => {
  const router = Router()
  router.use((req, res, next) => {
    res.locals.claude = req.header('x-claude') === '1'
    next()
  })
  return router
}

const setup = () => {
  const queries: EventsQuery[] = []
  const saves: [string, boolean][] = []
  const notes: [string, string][] = []
  const names: [string, string | null][] = []
  const proposals: [string, string][] = []
  const reads: [string, boolean][] = []
  const marks: string[][] = []
  const state = { clip: 'clips/a.mp4' as string | null, audio: 'clips/a.aac' as string | null, shapes: 'clips/a.shapes.json' as string | null, saved: true, named: false, fail: false, empty: true as boolean | null, emptyOn: true }
  const events = {
    list: (query: EventsQuery) => {
      queries.push(query)
      return [{ id: 'e1' }]
    },
    clipPath: (_id: string, h264: boolean) => (state.clip === null ? null : h264 ? `${state.clip}.h264` : state.clip),
    clipAudioPath: () => state.audio,
    clipShapesPath: () => state.shapes,
    setSaved: (id: string, saved: boolean) => {
      if (state.fail) throw new Error('disque plein')
      saves.push([id, saved])
      return state.saved
    },
    setName: (id: string, name: string | null) => {
      if (state.fail) throw new Error('disque plein')
      names.push([id, name])
      return state.saved ? (name ?? '').trim() : null
    },
    proposeName: (id: string, name: string) => {
      if (state.fail) throw new Error('disque plein')
      proposals.push([id, name])
      return state.saved ? { name, stored: !state.named } : null
    },
    setRead: (id: string, read: boolean) => {
      if (state.fail) throw new Error('disque plein')
      reads.push([id, read])
      return state.saved
    },
    setNote: (id: string, note: string) => {
      if (state.fail) throw new Error('disque plein')
      notes.push([id, note])
      return state.saved
    },
    markClaude: (id: string, kind: string, note: string, model: string) => {
      if (state.fail) throw new Error('disque plein')
      marks.push([id, kind, note, model])
      return state.saved ? { kind, note, model, at: 5, decision: null } : null
    },
    markClaudeEmpty: (id: string, model: string) => {
      if (state.fail) throw new Error('disque plein')
      marks.push([id, 'none', model])
      return state.empty
    },
    markChecked: (id: string, report?: unknown) => {
      if (state.fail) throw new Error('disque plein')
      marks.push(report === undefined ? [id, 'checked'] : [id, 'checked', JSON.stringify(report)])
      return state.saved
    },
  } as unknown as EventsService
  const files = { send: (res, path, type) => void res.send(`${path}|${type}`) } as BackupFiles
  return { app: routerApp(claudeMark(), eventsRouter(events, files, undefined, () => state.emptyOn)), queries, saves, notes, names, proposals, reads, marks, state }
}

test('GET /events : les paramètres sont lus et la limite arrondie vers le bas', async () => {
  const { app, queries } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/events`)).body, [{ id: 'e1' }])
    await call(`${url}/events?last=1&saved=1&camera=voliere-1&from=10&to=20.5&limit=3.9`)
    assert.deepEqual(queries, [
      { lastOnly: false, savedOnly: false, camera: undefined, from: undefined, to: undefined, limit: undefined },
      { lastOnly: true, savedOnly: true, camera: 'voliere-1', from: 10, to: 20.5, limit: 3 },
    ])
  })
})

test('GET /events : un paramètre invalide donne 400', async () => {
  const { app, queries } = setup()
  await withServer(app, async (url) => {
    for (const query of ['from=abc', 'to=abc', 'limit=abc', 'camera=a%20b', 'camera=a&camera=b', 'from=Infinity']) {
      const reply = await call(`${url}/events?${query}`)
      assert.deepEqual([reply.status, reply.body], [400, { error: 'bad query' }], query)
    }
    assert.equal(queries.length, 0)
  })
})

test('les clips : original, copie H.264 et son, 404 sans fichier ou avec un identifiant invalide', async () => {
  const { app, state } = setup()
  await withServer(app, async (url) => {
    assert.equal((await call(`${url}/clips/e1`)).body, 'clips/a.mp4|video/mp4')
    assert.equal((await call(`${url}/clips/e1/h264`)).body, 'clips/a.mp4.h264|video/mp4')
    assert.equal((await call(`${url}/clips/e1/audio`)).body, 'clips/a.aac|audio/aac')
    assert.equal((await call(`${url}/clips/e1/shapes`)).body, 'clips/a.shapes.json|application/json')
    assert.deepEqual((await call(`${url}/clips/a%20b/shapes`)).body, { error: 'shapes not found' })
    assert.equal((await call(`${url}/clips/a%20b`)).status, 404)
    assert.deepEqual((await call(`${url}/clips/a%20b/audio`)).body, { error: 'sound not found' })
    state.clip = null
    state.audio = null
    state.shapes = null
    assert.deepEqual((await call(`${url}/clips/e1/shapes`)).body, { error: 'shapes not found' })
    assert.deepEqual((await call(`${url}/clips/e1`)).body, { error: 'clip not found' })
    assert.deepEqual((await call(`${url}/clips/e1/audio`)).body, { error: 'sound not found' })
  })
})

test('PUT /clips/:id/saved : sauvegarder ou libérer', async () => {
  const { app, saves, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/saved`, 'PUT', { saved: true })).body, { id: 'e1', saved: true })
    assert.deepEqual((await call(`${url}/clips/e1/saved`, 'PUT', { saved: false })).body, { id: 'e1', saved: false })
    assert.deepEqual(saves, [
      ['e1', true],
      ['e1', false],
    ])
    for (const body of [{ saved: 'oui' }, {}, []]) assert.equal((await call(`${url}/clips/e1/saved`, 'PUT', body)).status, 400)
    // sans corps du tout
    assert.equal((await call(`${url}/clips/e1/saved`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/saved`, 'PUT', { saved: true })).status, 400)
    assert.equal((await call(`${url}/clips/e1/saved`, 'PUT', '{pas du json')).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/saved`, 'PUT', { saved: true })).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/saved`, 'PUT', { saved: true })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/note : poser ou vider la note', async () => {
  const { app, notes, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/note`, 'PUT', { note: '  renard  ' })).body, { id: 'e1', note: 'renard' })
    assert.deepEqual((await call(`${url}/clips/e1/note`, 'PUT', { note: 'x'.repeat(300) })).body, { id: 'e1', note: 'x'.repeat(200) })
    assert.deepEqual((await call(`${url}/clips/e1/note`, 'PUT', { note: '' })).body, { id: 'e1', note: '' })
    assert.equal(notes.length, 3)
    for (const body of [{ note: 3 }, {}, { note: 'x'.repeat(401) }]) assert.equal((await call(`${url}/clips/e1/note`, 'PUT', body)).status, 400)
    assert.equal((await call(`${url}/clips/e1/note`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/note`, 'PUT', { note: 'x' })).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/note`, 'PUT', { note: 'x' })).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/note`, 'PUT', { note: 'x' })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/name : l’utilisateur pose, change ou retire le nom', async () => {
  const { app, names, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/name`, 'PUT', { name: ' corneille ' })).body, { id: 'e1', name: 'corneille' })
    assert.deepEqual((await call(`${url}/clips/e1/name`, 'PUT', { name: null })).body, { id: 'e1', name: '' })
    assert.deepEqual(names, [['e1', ' corneille '], ['e1', null]])
    for (const body of [{ name: 3 }, {}, { name: 'x'.repeat(121) }]) assert.equal((await call(`${url}/clips/e1/name`, 'PUT', body)).status, 400)
    assert.equal((await call(`${url}/clips/e1/name`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/name`, 'PUT', { name: 'chat' })).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/name`, 'PUT', { name: 'chat' })).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/name`, 'PUT', { name: 'chat' })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/name avec la clé de Claude : une proposition, jamais un remplacement', async () => {
  const { app, names, proposals, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/name`, 'PUT', { name: 'corneille' }, CLAUDE)).body, { id: 'e1', name: 'corneille', stored: true })
    state.named = true
    assert.deepEqual((await call(`${url}/clips/e1/name`, 'PUT', { name: 'pie' }, CLAUDE)).body, { id: 'e1', name: 'pie', stored: false })
    assert.deepEqual(proposals, [['e1', 'corneille'], ['e1', 'pie']])
    assert.deepEqual(names, [])
    for (const body of [{ name: null }, { name: '  ' }, { name: 3 }, {}]) assert.equal((await call(`${url}/clips/e1/name`, 'PUT', body, CLAUDE)).status, 400)
    state.saved = false
    assert.equal((await call(`${url}/clips/e1/name`, 'PUT', { name: 'chat' }, CLAUDE)).status, 404)
  })
})

test('PUT /clips/:id/read : marquer lu ou non lu', async () => {
  const { app, reads, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/read`, 'PUT', { read: true })).body, { id: 'e1', read: true })
    assert.deepEqual((await call(`${url}/clips/e1/read`, 'PUT', { read: false })).body, { id: 'e1', read: false })
    assert.deepEqual(reads, [['e1', true], ['e1', false]])
    for (const body of [{ read: 'oui' }, { read: 1 }, {}]) assert.equal((await call(`${url}/clips/e1/read`, 'PUT', body)).status, 400)
    assert.equal((await call(`${url}/clips/e1/read`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/read`, 'PUT', { read: true })).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/read`, 'PUT', { read: true })).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/read`, 'PUT', { read: true })).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/claude : Claude repère un clip', async () => {
  const { app, marks, state } = setup()
  await withServer(app, async (url) => {
    const body = { kind: 'animal', note: 'renard', model: 'sonnet' }
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', body)).body, { id: 'e1', kind: 'animal', note: 'renard', model: 'sonnet', at: 5, decision: null })
    assert.deepEqual(marks, [['e1', 'animal', 'renard', 'sonnet']])
    for (const kind of ['person', 'bird', 'cat', 'other']) assert.equal((await call(`${url}/clips/e1/claude`, 'PUT', { ...body, kind })).status, 200)
    for (const bad of [{ ...body, kind: 'chat' }, { ...body, note: 3 }, { ...body, note: 'x'.repeat(401) }, { ...body, model: 3 }, { ...body, model: 'x'.repeat(41) }, {}])
      assert.equal((await call(`${url}/clips/e1/claude`, 'PUT', bad)).status, 400)
    assert.equal((await call(`${url}/clips/e1/claude`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/claude`, 'PUT', body)).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', body)).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/claude`, 'PUT', body)).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/checked : le scan a regardé le clip', async () => {
  const { app, marks, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/checked`, 'PUT')).body, { id: 'e1', checked: true })
    assert.deepEqual(marks, [['e1', 'checked']])
    assert.equal((await call(`${url}/clips/a%20b/checked`, 'PUT')).status, 400)
    // Avec le résultat de l'analyse : il est transmis au journal ; une valeur absente prend son défaut.
    marks.length = 0
    assert.equal((await call(`${url}/clips/e1/checked`, 'PUT', { result: 'positive', kind: 'cat', note: 'un chat', model: 'sonnet' })).status, 200)
    assert.equal((await call(`${url}/clips/e1/checked`, 'PUT', { result: 'doubt', kind: null })).status, 200)
    assert.equal((await call(`${url}/clips/e1/checked`, 'PUT', { result: 'negative' })).status, 200)
    assert.equal((await call(`${url}/clips/e1/checked`, 'PUT', {})).status, 200)
    assert.deepEqual(marks, [
      ['e1', 'checked', '{"result":"positive","kind":"cat","note":"un chat","model":"sonnet"}'],
      ['e1', 'checked', '{"result":"doubt","kind":null,"note":"","model":""}'],
      ['e1', 'checked', '{"result":"negative","kind":null,"note":"","model":""}'],
      ['e1', 'checked'],
    ])
    for (const body of [{ result: 'autre' }, { result: 'positive', kind: 'dragon' }, { result: 'positive', note: 3 }, { result: 'positive', note: 'x'.repeat(401) }, { result: 'positive', model: 'm'.repeat(41) }, { result: 'positive', model: 4 }]) {
      assert.equal((await call(`${url}/clips/e1/checked`, 'PUT', body)).status, 400, JSON.stringify(body))
    }
    marks.length = 0
    assert.equal((await call(`${url}/clips/e1/checked`, 'PUT')).status, 200)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/checked`, 'PUT')).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/checked`, 'PUT')).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/claude avec kind none : le clip vide est rangé, sauf interrupteur coupé ; jamais d’alerte', async () => {
  const { app, marks, state } = setup()
  await withServer(app, async (url) => {
    const body = { kind: 'none', note: '', model: 'sonnet' }
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', body)).body, { id: 'e1', kind: 'none', stored: true })
    assert.deepEqual(marks, [['e1', 'none', 'sonnet']])
    state.empty = false
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', body)).body, { id: 'e1', kind: 'none', stored: false })
    state.empty = true
    state.emptyOn = false
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', body)).body, { id: 'e1', kind: 'none', stored: false })
    assert.equal(marks.length, 2)
    state.clip = null
    assert.equal((await call(`${url}/clips/e1/claude`, 'PUT', body)).status, 404)
    state.clip = 'clips/a.mp4'
    state.emptyOn = true
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/claude`, 'PUT', body)).status, 500)
    } finally {
      log.mock.restore()
    }
  })
})

test('PUT /clips/:id/claude avec kind none : sans interrupteur donné, activé', async () => {
  const marks: string[] = []
  const events = { clipPath: () => 'clips/a.mp4', markClaudeEmpty: (id: string) => marks.push(id) > 0 } as unknown as EventsService
  await withServer(routerApp(eventsRouter(events, {} as BackupFiles)), async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/claude`, 'PUT', { kind: 'none', note: '', model: 'sonnet' })).body, { id: 'e1', kind: 'none', stored: true })
    assert.deepEqual(marks, ['e1'])
  })
})
