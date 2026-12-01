// Tests de la liste des clips sauvegardés.
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { test } from 'node:test'
import { createHouseStateTable } from './houseState.ts'
import { readClaudeEmptyIds, readClaudePendingIds, readClaudeSpottedIds, readSavedIds } from './savedClips.ts'
import { putState } from './testing.ts'

const memory = () => {
  const db = new DatabaseSync(':memory:')
  createHouseStateTable(db)
  return db
}

test('table absente (base illisible) : null (rien ne sera effacé)', () => {
  assert.equal(readSavedIds(new DatabaseSync(':memory:')), null)
})

test('document absent : aucun clip sauvegardé', () => {
  assert.deepEqual(readSavedIds(memory()), new Set())
})

test('document lu : les identifiants texte seulement', () => {
  const db = memory()
  putState(db, 'saved-clips', JSON.stringify({ ids: ['a', 3, 'b'] }))
  assert.deepEqual(readSavedIds(db), new Set(['a', 'b']))
})

test('document abîmé ou sans liste : null', () => {
  const db = memory()
  putState(db, 'saved-clips', '{pas du json')
  assert.equal(readSavedIds(db), null)
  putState(db, 'saved-clips', '{"ids": "non"}')
  assert.equal(readSavedIds(db), null)
})

test('clips repérés par Claude : base illisible ou document abîmé = null, absent = aucun', () => {
  assert.equal(readClaudePendingIds(new DatabaseSync(':memory:')), null)
  const db = memory()
  assert.deepEqual(readClaudePendingIds(db), new Set())
  putState(db, 'claude-clips', '{pas du json')
  assert.equal(readClaudePendingIds(db), null)
  putState(db, 'claude-clips', '{"clips": null}')
  assert.equal(readClaudePendingIds(db), null)
})

test('clips repérés par Claude : seulement ceux pas encore jugés', () => {
  const db = memory()
  putState(db, 'claude-clips', JSON.stringify({ clips: { attente: { decision: null }, sansDecision: {}, garde: { decision: 'keep' }, jete: { decision: 'drop' }, nul: null, texte: 'x' } }))
  assert.deepEqual(readClaudePendingIds(db), new Set(['attente', 'sansDecision']))
})

test('clips repérés par Claude (tous) et clips vides : absent = aucun, abîmé = null', () => {
  assert.equal(readClaudeSpottedIds(new DatabaseSync(':memory:')), null)
  assert.equal(readClaudeEmptyIds(new DatabaseSync(':memory:')), null)
  const db = memory()
  assert.deepEqual(readClaudeSpottedIds(db), new Set())
  assert.deepEqual(readClaudeEmptyIds(db), new Set())
  putState(db, 'claude-clips', JSON.stringify({ clips: { a: { decision: 'keep' }, b: {} } }))
  assert.deepEqual(readClaudeSpottedIds(db), new Set(['a', 'b']))
  putState(db, 'claude-empty-clips', JSON.stringify({ clips: { 'c.1': {}, 'pas/bon': {} } }))
  assert.deepEqual(readClaudeEmptyIds(db), new Set(['c.1']))
  putState(db, 'claude-empty-clips', JSON.stringify({ clips: ['x'] }))
  assert.equal(readClaudeEmptyIds(db), null)
  putState(db, 'claude-empty-clips', '{pas du json')
  assert.equal(readClaudeEmptyIds(db), null)
  putState(db, 'claude-clips', '{"clips": 3}')
  assert.equal(readClaudeSpottedIds(db), null)
})
