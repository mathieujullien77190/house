import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { BackupFiles } from '../lib/backupFiles.ts'
import type { EventsQuery, EventsService } from '../services/eventsService.ts'
import { call, routerApp, withServer } from '../testing/helpers.ts'
import { eventsRouter } from './events.ts'

const setup = () => {
  const queries: EventsQuery[] = []
  const saves: [string, boolean][] = []
  const notes: [string, string][] = []
  const emojis: [string, string | null][] = []
  const reads: [string, boolean][] = []
  const marks: string[][] = []
  const decisions: string[][] = []
  const state = { clip: 'clips/a.mp4' as string | null, audio: 'clips/a.aac' as string | null, shapes: 'clips/a.shapes.json' as string | null, saved: true, fail: false, empty: true as boolean | null, emptyOn: true }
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
    setEmoji: (id: string, emoji: string | null) => {
      if (state.fail) throw new Error('disque plein')
      emojis.push([id, emoji])
      return state.saved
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
    markChecked: (id: string) => {
      if (state.fail) throw new Error('disque plein')
      marks.push([id, 'checked'])
      return state.saved
    },
    decideClaude: (id: string, decision: string) => {
      if (state.fail) throw new Error('disque plein')
      decisions.push([id, decision])
      return state.saved
    },
  } as unknown as EventsService
  const files = { send: (res, path, type) => void res.send(`${path}|${type}`) } as BackupFiles
  return { app: routerApp(eventsRouter(events, files, undefined, () => state.emptyOn)), queries, saves, notes, emojis, reads, marks, decisions, state }
}

test('GET /events : les paramètres sont lus et la limite arrondie vers le bas', async () => {
  const { app, queries } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/events`)).body, [{ id: 'e1' }])
    await call(`${url}/events?last=1&saved=1&camera=voliere-1&from=10&to=20.5&limit=3.9`)
    assert.deepEqual(queries, [
      { lastOnly: false, savedOnly: false, claudeOnly: false, camera: undefined, from: undefined, to: undefined, limit: undefined },
      { lastOnly: true, savedOnly: true, claudeOnly: false, camera: 'voliere-1', from: 10, to: 20.5, limit: 3 },
    ])
    await call(`${url}/events?claude=1`)
    assert.equal(queries[2].claudeOnly, true)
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

test('PUT /clips/:id/emoji : poser ou retirer l’emoji', async () => {
  const { app, emojis, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/emoji`, 'PUT', { emoji: '🦊' })).body, { id: 'e1', emoji: '🦊' })
    assert.deepEqual((await call(`${url}/clips/e1/emoji`, 'PUT', { emoji: null })).body, { id: 'e1', emoji: '' })
    assert.deepEqual(emojis, [['e1', '🦊'], ['e1', null]])
    for (const body of [{ emoji: 'renard' }, { emoji: '' }, { emoji: 3 }, {}, { emoji: 'a🦊' }]) assert.equal((await call(`${url}/clips/e1/emoji`, 'PUT', body)).status, 400)
    assert.equal((await call(`${url}/clips/e1/emoji`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/emoji`, 'PUT', { emoji: '🦊' })).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/emoji`, 'PUT', { emoji: '🦊' })).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/emoji`, 'PUT', { emoji: '🦊' })).status, 500)
    } finally {
      log.mock.restore()
    }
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

test('PUT /clips/:id/claude/decision : garder ou jeter un clip repéré', async () => {
  const { app, decisions, state } = setup()
  await withServer(app, async (url) => {
    assert.deepEqual((await call(`${url}/clips/e1/claude/decision`, 'PUT', { decision: 'keep' })).body, { id: 'e1', decision: 'keep' })
    assert.deepEqual((await call(`${url}/clips/e1/claude/decision`, 'PUT', { decision: 'drop' })).body, { id: 'e1', decision: 'drop' })
    assert.deepEqual(decisions, [['e1', 'keep'], ['e1', 'drop']])
    for (const bad of [{ decision: 'oui' }, {}]) assert.equal((await call(`${url}/clips/e1/claude/decision`, 'PUT', bad)).status, 400)
    assert.equal((await call(`${url}/clips/e1/claude/decision`, 'PUT')).status, 400)
    assert.equal((await call(`${url}/clips/a%20b/claude/decision`, 'PUT', { decision: 'keep' })).status, 400)
    state.saved = false
    assert.deepEqual((await call(`${url}/clips/e1/claude/decision`, 'PUT', { decision: 'keep' })).body, { error: 'clip not found' })
    state.fail = true
    const log = mock.method(console, 'error', () => undefined)
    try {
      assert.equal((await call(`${url}/clips/e1/claude/decision`, 'PUT', { decision: 'keep' })).status, 500)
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
