import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createOpeningLogTable, parseOpening, recordOpening } from './openingLog.ts'

const raw = (patch: Record<string, unknown> = {}): Record<string, unknown> => ({ at: 1_800_000_000, opening: 'portail', name: 'Portail', open: true, battery: 80, away: false, ...patch })

const memory = () => {
  const db = new DatabaseSync(':memory:')
  createOpeningLogTable(db)
  return db
}

test('parseOpening : un changement bien formé, ou null', () => {
  assert.deepEqual(parseOpening(raw()), { happened_at: 1_800_000_000, opening: 'portail', name: 'Portail', open: 1, battery: 80, away: 0 })
  assert.deepEqual(parseOpening(raw({ at: 1.9, open: false, battery: 55.6, away: true })), { happened_at: 1, opening: 'portail', name: 'Portail', open: 0, battery: 56, away: 1 })
  assert.equal(parseOpening(raw({ battery: null }))?.battery, null)
  assert.equal(parseOpening(raw({ battery: Infinity }))?.battery, null)
  assert.equal(parseOpening(raw({ at: 'hier' })), null)
  assert.equal(parseOpening(raw({ at: Infinity })), null)
  assert.equal(parseOpening(raw({ opening: 1 })), null)
  assert.equal(parseOpening(raw({ name: 1 })), null)
  assert.equal(parseOpening(raw({ open: 'oui' })), null)
})

test('recordOpening : range un changement nouveau, refuse un changement abîmé ou déjà là', () => {
  const db = memory()
  assert.equal(recordOpening(db, raw({ at: 10 })), true)
  assert.equal(recordOpening(db, raw({ at: 10 })), false)
  assert.equal(recordOpening(db, raw({ at: 'hier' })), false)
  assert.equal(recordOpening(db, raw({ at: 10, open: false })), true)
  assert.equal((db.prepare('SELECT COUNT(*) AS n FROM opening_log').get() as { n: number }).n, 2)
})
