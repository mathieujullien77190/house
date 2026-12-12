import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase } from '../db/database.ts'
import { memoryDoc, withTempDir } from '../testing/helpers.ts'
import { CAMERA, createMotionIntrusion, TICK_MS } from './motionIntrusionService.ts'

const prepare = (dir: string, withTable: boolean, rows = '') => {
  const file = `${dir}/s.db`
  const raw = new DatabaseSync(file)
  if (withTable) raw.exec(`CREATE TABLE feeder_motion (id INTEGER PRIMARY KEY AUTOINCREMENT, camera TEXT); ${rows}`)
  raw.close()
  return openDatabase(file)
}

const add = (dir: string, camera: string) => {
  const raw = new DatabaseSync(`${dir}/s.db`)
  raw.exec(`INSERT INTO feeder_motion (camera) VALUES ('${camera}')`)
  raw.close()
}

test('l’interrupteur : coupé par défaut, document illisible ou faux coupé, setEnabled écrit', async () => {
  await withTempDir((dir) => {
    const db = prepare(dir, true)
    try {
      const store = memoryDoc()
      const detection = createMotionIntrusion({ db, store, intrusion: { get: () => ({ active: false, since: null }), start: async () => ({ active: true, since: 1, lights: 0, alarm: null }) } })
      assert.deepEqual(detection.get(), { enabled: false })
      assert.deepEqual(detection.setEnabled(true), { enabled: true })
      assert.deepEqual(JSON.parse(store.text() ?? ''), { enabled: true })
      assert.deepEqual(detection.get(), { enabled: true })
      store.write('pas du json')
      assert.deepEqual(detection.get(), { enabled: false })
      store.write('{"enabled":"oui"}')
      assert.deepEqual(detection.get(), { enabled: false })
    } finally {
      db.close()
    }
  })
})

test('tick : pas de nouveau mouvement, autre caméra, désactivé, déjà en cours, puis lancement', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true, `INSERT INTO feeder_motion (camera) VALUES ('${CAMERA}');`)
    try {
      let active = false
      const starts: number[] = []
      const logs: string[] = []
      const store = memoryDoc()
      const detection = createMotionIntrusion({
        db,
        store,
        log: (message) => logs.push(message),
        intrusion: {
          get: () => ({ active, since: null }),
          start: async () => {
            starts.push(1)
            return { active: true, since: 1, lights: 0, alarm: null }
          },
        },
      })
      // le mouvement d'avant le démarrage ne compte pas
      assert.equal(await detection.tick(), false)
      add(dir, 'autre')
      assert.equal(await detection.tick(), false)
      // désactivé : le mouvement est vu mais rien ne part
      add(dir, CAMERA)
      assert.equal(await detection.tick(), false)
      detection.setEnabled(true)
      // intrusion déjà en cours
      active = true
      add(dir, CAMERA)
      assert.equal(await detection.tick(), false)
      active = false
      add(dir, CAMERA)
      assert.equal(await detection.tick(), true)
      assert.deepEqual(starts, [1])
      assert.equal(logs.length, 1)
      assert.equal(await detection.tick(), false)
    } finally {
      db.close()
    }
  })
})

test('table absente : rien de vu, aucune erreur', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, false)
    try {
      const detection = createMotionIntrusion({ db, store: memoryDoc(), intrusion: { get: () => ({ active: false, since: null }), start: async () => ({ active: true, since: 1, lights: 0, alarm: null }) } })
      assert.equal(await detection.tick(), false)
    } finally {
      db.close()
    }
  })
})

test('start : un tour toutes les 2 s, les erreurs sont avalées, et on peut l’arrêter ; journal par défaut', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true)
    const log = mock.method(console, 'log', () => undefined)
    mock.timers.enable({ apis: ['setInterval'] })
    try {
      const store = memoryDoc('{"enabled":true}')
      let started = 0
      const detection = createMotionIntrusion({
        db,
        store,
        intrusion: {
          get: () => ({ active: false, since: null }),
          start: async () => {
            started += 1
            throw new Error('enceinte')
          },
        },
      })
      const stop = detection.start()
      add(dir, CAMERA)
      mock.timers.tick(TICK_MS)
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(started, 1)
      assert.equal(log.mock.callCount(), 1)
      stop()
      add(dir, CAMERA)
      mock.timers.tick(TICK_MS * 2)
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(started, 1)
    } finally {
      mock.timers.reset()
      log.mock.restore()
      db.close()
    }
  })
})
