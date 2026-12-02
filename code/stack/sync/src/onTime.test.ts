import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCameraEnergyTable } from './cameraEnergy.ts'
import { markOnTimeSince, onTimeOf, readOnTimeSince } from './onTime.ts'
import { testContext } from './testing.ts'

test('une table créée avant la colonne la reçoit, sans perdre ses lignes ; le « depuis » ne se pose qu’une fois', () => {
  const { db } = testContext()
  db.exec('DROP TABLE camera_energy')
  db.exec('CREATE TABLE camera_energy (camera TEXT NOT NULL, hour TEXT NOT NULL, wh_offpeak REAL NOT NULL DEFAULT 0, wh_peak REAL NOT NULL DEFAULT 0, cost REAL NOT NULL DEFAULT 0, PRIMARY KEY (camera, hour))')
  db.exec("INSERT INTO camera_energy (camera, hour, wh_offpeak) VALUES ('a', 'h', 2)")
  createCameraEnergyTable(db)
  createCameraEnergyTable(db)
  assert.deepEqual(db.prepare('SELECT wh_offpeak, seconds_on FROM camera_energy').all().map((row) => ({ ...row })), [{ wh_offpeak: 2, seconds_on: null }])
  assert.equal(readOnTimeSince(db), null)
  markOnTimeSince(db, Date.parse('2026-12-02T10:00:00Z'))
  markOnTimeSince(db, Date.parse('2026-12-03T10:00:00Z'))
  assert.equal(readOnTimeSince(db), '2026-12-02T10:00:00.000Z')
  assert.deepEqual(onTimeOf(db, null), { onSeconds: null, onSince: null })
  assert.deepEqual(onTimeOf(db, 0), { onSeconds: 0, onSince: '2026-12-02T10:00:00.000Z' })
})
