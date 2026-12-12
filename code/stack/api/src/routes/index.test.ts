import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import type { AiChatStore } from '../lib/aiChatStore.ts'
import { createClaudeAutomations } from '../lib/claudeAutomations.ts'
import type { BackupFiles } from '../lib/backupFiles.ts'
import type { SavedClipsStore } from '../lib/savedClipsStore.ts'
import type { CablesStore } from '../lib/cablesStore.ts'
import type { MarkersStore } from '../lib/markersStore.ts'
import type { ZonesStore } from '../lib/zonesStore.ts'
import type { CamerasService } from '../services/camerasService.ts'
import type { EventsService } from '../services/eventsService.ts'
import type { LiveService } from '../services/liveService.ts'
import type { SnapshotsService } from '../services/snapshotsService.ts'
import { call, memoryDoc, routerApp, withServer } from '../testing/helpers.ts'
import { createRoutes, NO_LAN, SECURED_PATHS, type Services } from './index.ts'

const KEY = 'une-cle-assez-longue'

const services: Services = {
  cameras: { liveStreams: () => [], lastImages: () => [] } as unknown as CamerasService,
  events: {} as EventsService,
  snapshots: {} as SnapshotsService,
  live: {} as LiveService,
  hue: null,
  plug: null,
  ac: null,
  shutters: null,
  shuttersAuto: null,
  heating: null,
  box: null,
  boxRepository: null,
  poe: null,
  zoom: null,
  files: {} as BackupFiles,
  zones: { get: () => ({}) } as unknown as ZonesStore,
  markers: { get: () => ({}) } as unknown as MarkersStore,
  cables: { get: () => [] } as unknown as CablesStore,
  recorderUrl: null,
  savedClips: {} as SavedClipsStore,
}

test('les chemins protégés exigent la clé, welcome et logout non', async () => {
  // les faux services vides font échouer certaines routes une fois la clé donnée : seul le 401 compte ici
  const log = mock.method(console, 'error', () => undefined)
  await withServer(routerApp(createRoutes(KEY, services)), async (url) => {
    assert.equal((await call(`${url}/welcome`)).status, 200)
    assert.equal((await call(`${url}/logout`)).status, 200)
    // pas de certificat configuré
    assert.equal((await call(`${url}/rootCA.crt`)).status, 404)
    assert.ok(SECURED_PATHS.includes('/fridge'))
    for (const path of SECURED_PATHS) {
      assert.equal((await call(`${url}${path}`)).status, 401, path)
      assert.notEqual((await call(`${url}${path}`, 'GET', undefined, { 'X-House-Key': KEY })).status, 401, path)
    }
  }).finally(() => log.mock.restore())
})

test('sans configuration de la page du réseau : document absent, écriture sans effet', () => {
  assert.throws(() => NO_LAN.doc.read(), { code: 'ENOENT' })
  assert.equal(NO_LAN.doc.write('{}'), undefined)
  assert.equal(NO_LAN.key, '')
})

test('un clip repéré par Claude : une alerte dans le chat IA, qui ne gêne jamais le marquage', async () => {
  const notes: string[] = []
  const state = { fail: false }
  const aiChat = {
    notify: (text: string) => {
      if (state.fail) throw new Error('illisible')
      notes.push(text)
    },
  } as unknown as AiChatStore
  const events = { markClaude: (_id: string, kind: string, note: string) => ({ kind, note, model: 'm', at: 1, decision: null }) } as unknown as EventsService
  const headers = { 'X-House-Key': KEY }
  const mark = (url: string, note: string) => call(`${url}/clips/1796114472.6-potager/claude`, 'PUT', { kind: 'animal', note, model: 'm' }, headers)
  await withServer(routerApp(createRoutes(KEY, { ...services, events, aiChat })), async (url) => {
    assert.equal((await mark(url, 'renard')).status, 200)
    assert.equal((await mark(url, 'chat roux')).status, 200)
    assert.equal((await mark(url, 'pie')).status, 200)
    assert.equal(notes.length, 1)
    assert.match(notes[0], /renard/)
    state.fail = true
    assert.equal((await mark(url, 'renard')).status, 200)
  })
  await withServer(routerApp(createRoutes(KEY, { ...services, events })), async (url) => {
    assert.equal((await mark(url, 'renard')).status, 200)
  })
  assert.equal(notes.length, 1)
})

test('les interrupteurs de Claude : alertes coupées, pas de message ; clips vides coupés, rien de rangé', async () => {
  const notes: string[] = []
  const aiChat = { notify: (text: string) => void notes.push(text) } as unknown as AiChatStore
  const stored: string[] = []
  const events = {
    clipPath: () => 'clips/a.mp4',
    markClaude: (_id: string, kind: string, note: string) => ({ kind, note, model: 'm', at: 1, decision: null }),
    markClaudeEmpty: (id: string) => stored.push(id) > 0,
  } as unknown as EventsService
  const headers = { 'X-House-Key': KEY }
  const id = '1796114472.6-potager'
  const claudeAutomations = createClaudeAutomations(memoryDoc(JSON.stringify({ alerts: false, emptyClips: false })))
  await withServer(routerApp(createRoutes(KEY, { ...services, events, aiChat, claudeAutomations })), async (url) => {
    assert.equal((await call(`${url}/clips/${id}/claude`, 'PUT', { kind: 'animal', note: 'renard', model: 'm' }, headers)).status, 200)
    assert.deepEqual((await call(`${url}/clips/${id}/claude`, 'PUT', { kind: 'none', note: '', model: 'm' }, headers)).body, { id, kind: 'none', stored: false })
  })
  assert.deepEqual([notes, stored], [[], []])
  await withServer(routerApp(createRoutes(KEY, { ...services, events, aiChat })), async (url) => {
    assert.deepEqual((await call(`${url}/clips/${id}/claude`, 'PUT', { kind: 'none', note: '', model: 'm' }, headers)).body, { id, kind: 'none', stored: true })
  })
  assert.deepEqual(stored, [id])
})

test('un humain filmé quand la maison est « présent » : pas d’alerte ; parti ou en vacances : alerte', async () => {
  const notes: string[] = []
  const aiChat = { notify: (text: string) => void notes.push(text) } as unknown as AiChatStore
  const events = { markClaude: (_id: string, kind: string, note: string) => ({ kind, note, model: 'm', at: 1, decision: null }) } as unknown as EventsService
  const state = { away: false, vacation: false }
  const absence = { get: () => ({ away: state.away, since: state.away ? 1000 : null }) } as unknown as Services['absence']
  const vacation = { get: () => ({ enabled: state.vacation, since: state.vacation ? 1000 : null }) } as unknown as Services['vacation']
  await withServer(routerApp(createRoutes(KEY, { ...services, events, aiChat, absence, vacation })), async (url) => {
    const mark = () => call(`${url}/clips/1796114472.6-potager/claude`, 'PUT', { kind: 'person', note: 'un homme', model: 'm' }, { 'X-House-Key': KEY })
    assert.equal((await mark()).status, 200)
    assert.equal(notes.length, 0)
    state.away = true
    await mark()
    assert.equal(notes.length, 1)
    state.away = false
    state.vacation = true
    await mark()
    assert.equal(notes.length, 2)
  })
})

test('sans service des câbles, /cables n’est pas monté', async () => {
  const without: Services = { ...services, cables: undefined }
  await withServer(routerApp(createRoutes(KEY, without)), async (url) => {
    assert.equal((await call(`${url}/cables`, 'GET', undefined, { 'X-House-Key': KEY })).status, 404)
  })
})
