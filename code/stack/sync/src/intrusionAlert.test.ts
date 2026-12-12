import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { clearIntrusionAlert, readIntrusionAlert } from './intrusionAlert.ts'
import { createHouseStateTable, HOUSE_STATE_TABLE } from './houseState.ts'

const memory = () => {
  const db = new DatabaseSync(':memory:')
  createHouseStateTable(db)
  return db
}

const put = (db: DatabaseSync, value: string) => db.prepare(`INSERT OR REPLACE INTO ${HOUSE_STATE_TABLE} (key, value, updated_at) VALUES ('intrusion-alert', ?, 1)`).run(value)

test('readIntrusionAlert : le moment, ou null (absent, vide, abîmé, autre type)', () => {
  const db = memory()
  assert.deepEqual(readIntrusionAlert(db), { since: null })
  put(db, '{"since":1700000000}')
  assert.deepEqual(readIntrusionAlert(db), { since: 1700000000 })
  put(db, '{"since":null}')
  assert.deepEqual(readIntrusionAlert(db), { since: null })
  put(db, 'null')
  assert.deepEqual(readIntrusionAlert(db), { since: null })
  put(db, '{"since":"hier"}')
  assert.deepEqual(readIntrusionAlert(db), { since: null })
  put(db, 'pas du json')
  assert.deepEqual(readIntrusionAlert(db), { since: null })
})

test('clearIntrusionAlert : remet à zéro, que le document existe ou non', () => {
  const db = memory()
  clearIntrusionAlert(db, 5)
  assert.deepEqual(readIntrusionAlert(db), { since: null })
  put(db, '{"since":9}')
  clearIntrusionAlert(db, 6)
  assert.deepEqual(readIntrusionAlert(db), { since: null })
  assert.equal((db.prepare(`SELECT updated_at FROM ${HOUSE_STATE_TABLE} WHERE key = 'intrusion-alert'`).get() as { updated_at: number }).updated_at, 6)
})
