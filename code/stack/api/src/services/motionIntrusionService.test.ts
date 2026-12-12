import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { openDatabase } from '../db/database.ts'
import { memoryDoc, withTempDir } from '../testing/helpers.ts'
import { CAMERA, CONFIRM_SECONDS, COOLDOWN_SECONDS, createMotionIntrusion, TICK_MS } from './motionIntrusionService.ts'

const prepare = (dir: string, withTable: boolean, rows = '') => {
  const file = `${dir}/s.db`
  const raw = new DatabaseSync(file)
  if (withTable) raw.exec(`CREATE TABLE feeder_motion (id INTEGER PRIMARY KEY AUTOINCREMENT, camera TEXT, started_at INTEGER, ended_at INTEGER); ${rows}`)
  raw.close()
  return openDatabase(file)
}

/** Un mouvement noté par House Sync : début, fin (null = encore ouvert). */
const add = (dir: string, camera: string, startedAt: number, endedAt: number | null) => {
  const raw = new DatabaseSync(`${dir}/s.db`)
  raw.exec(`INSERT INTO feeder_motion (camera, started_at, ended_at) VALUES ('${camera}', ${startedAt}, ${endedAt ?? 'NULL'})`)
  raw.close()
}

test('l’interrupteur : coupé par défaut, document illisible ou faux coupé, setEnabled écrit', async () => {
  await withTempDir((dir) => {
    const db = prepare(dir, true)
    try {
      const store = memoryDoc()
      const detection = createMotionIntrusion({ db, store, intrusion: { get: () => ({ active: false, since: null }), start: async () => ({ active: true, since: 1, lights: 0, alarm: null }) } })
      assert.deepEqual(detection.get(), { enabled: false, siren: true })
      assert.deepEqual(detection.setEnabled(true), { enabled: true, siren: true })
      assert.deepEqual(JSON.parse(store.text() ?? ''), { enabled: true, siren: true })
      assert.deepEqual(detection.setEnabled(true, false), { enabled: true, siren: false })
      assert.deepEqual(detection.setEnabled(true), { enabled: true, siren: false })
      detection.setEnabled(true, true)
      assert.deepEqual(detection.get(), { enabled: true, siren: true })
      store.write('pas du json')
      assert.deepEqual(detection.get(), { enabled: false, siren: true })
      store.write('{"enabled":"oui"}')
      assert.deepEqual(detection.get(), { enabled: false, siren: true })
    } finally {
      db.close()
    }
  })
})

const idle = { get: () => ({ active: false, since: null }), start: async () => ({ active: true, since: 1, lights: 0, alarm: null }) }

/** Un détecteur sur une horloge que le test avance, et un intrusion simulé. */
const rig = (db: ReturnType<typeof prepare>, enabled = true) => {
  const clock = { at: 1000 }
  const state = { active: false }
  const starts: number[] = []
  const logs: string[] = []
  const detection = createMotionIntrusion({
    db,
    store: memoryDoc(enabled ? '{"enabled":true}' : undefined),
    now: () => clock.at,
    log: (message) => logs.push(message),
    intrusion: {
      get: () => ({ active: state.active, since: null }),
      start: async () => {
        starts.push(clock.at)
        return { active: true, since: 1, lights: 0, alarm: null }
      },
    },
  })
  return { detection, clock, state, starts, logs }
}

test('tick : un parasite court ne lance rien, un mouvement qui dure lance l’alarme', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true)
    try {
      const { detection, starts, logs } = rig(db)
      assert.equal(await detection.tick(), false)
      add(dir, CAMERA, 1000, 1000 + CONFIRM_SECONDS - 1)
      assert.equal(await detection.tick(), false)
      add(dir, CAMERA, 1010, null)
      assert.equal(await detection.tick(), false)
      add(dir, 'autre', 1020, 1030)
      assert.equal(await detection.tick(), false)
      add(dir, CAMERA, 1040, 1040 + CONFIRM_SECONDS)
      assert.equal(await detection.tick(), true)
      assert.deepEqual(starts, [1000])
      assert.equal(logs.length, 1)
      assert.equal(await detection.tick(), false)
    } finally {
      db.close()
    }
  })
})

test('tick : interrupteur coupé, le mouvement est vu mais rien ne part', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true)
    try {
      const { detection, starts } = rig(db, false)
      add(dir, CAMERA, 1000, 1010)
      assert.equal(await detection.tick(), false)
      detection.setEnabled(true)
      assert.equal(await detection.tick(), false)
      assert.deepEqual(starts, [])
    } finally {
      db.close()
    }
  })
})

test('tick : repos après une intrusion, pendant et après son arrêt', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true)
    try {
      const { detection, clock, state, starts, logs } = rig(db)
      // mouvement pendant l'intrusion : consommé, rien ne part, le repos court
      state.active = true
      add(dir, CAMERA, 1000, 1010)
      assert.equal(await detection.tick(), false)
      // intrusion arrêtée, mais le repos continue
      state.active = false
      clock.at += COOLDOWN_SECONDS - 1
      add(dir, CAMERA, 1100, 1110)
      assert.equal(await detection.tick(), false)
      assert.equal(logs.length, 1)
      assert.match(logs[0], /repos/)
      assert.deepEqual(starts, [])
      // le repos est fini : un mouvement lance
      clock.at += COOLDOWN_SECONDS
      add(dir, CAMERA, 1200, 1210)
      assert.equal(await detection.tick(), true)
      assert.deepEqual(starts, [clock.at])
    } finally {
      db.close()
    }
  })
})

test('mouvements déjà notés au démarrage ignorés, ligne supprimée sans effet', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true, `INSERT INTO feeder_motion (camera, started_at, ended_at) VALUES ('${CAMERA}', 500, 600);`)
    try {
      const { detection, starts } = rig(db)
      assert.equal(await detection.tick(), false)
      add(dir, CAMERA, 700, 710)
      assert.equal(await detection.tick(), true)
      const raw = new DatabaseSync(`${dir}/s.db`)
      raw.exec('DELETE FROM feeder_motion')
      raw.close()
      assert.equal(await detection.tick(), false)
      assert.equal(starts.length, 1)
    } finally {
      db.close()
    }
  })
})

test('table absente : rien de vu, aucune erreur', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, false)
    try {
      const detection = createMotionIntrusion({ db, store: memoryDoc(), intrusion: idle })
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
      let clock = 1000
      const detection = createMotionIntrusion({
        db,
        store,
        now: () => clock,
        intrusion: {
          get: () => ({ active: false, since: null }),
          start: async () => {
            started += 1
            throw new Error('enceinte')
          },
        },
      })
      const stop = detection.start()
      add(dir, CAMERA, 1000, 1010)
      mock.timers.tick(TICK_MS)
      await new Promise((resolve) => setImmediate(resolve))
      assert.equal(started, 1)
      assert.equal(log.mock.callCount(), 1)
      stop()
      clock += COOLDOWN_SECONDS * 2
      add(dir, CAMERA, 2000, 2010)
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

test('muet : l’intrusion part sans la sirène, et le journal le dit', async () => {
  await withTempDir(async (dir) => {
    const db = prepare(dir, true)
    try {
      const options: unknown[] = []
      const logs: string[] = []
      const detection = createMotionIntrusion({
        db,
        store: memoryDoc('{"enabled":true,"siren":false}'),
        now: () => 1000,
        log: (message) => logs.push(message),
        intrusion: {
          get: () => ({ active: false, since: null }),
          start: async (option) => {
            options.push(option)
            return { active: true, since: 1, lights: 0, alarm: false }
          },
        },
      })
      add(dir, CAMERA, 1000, 1000 + CONFIRM_SECONDS)
      assert.equal(await detection.tick(), true)
      assert.deepEqual(options, [{ siren: false }])
      assert.deepEqual(logs, ['intrusion : mouvement vu par la caméra du salon (muet)'])
    } finally {
      db.close()
    }
  })
})
