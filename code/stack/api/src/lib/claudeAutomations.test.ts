import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClaudeAutomations } from './claudeAutomations.ts'

test('tout est activé par défaut, et pour un document abîmé ou une valeur manquante', () => {
  assert.deepEqual(createClaudeAutomations(memoryDoc()).get(), { recaps: true, alerts: true, emptyClips: true, scan: true })
  assert.deepEqual(createClaudeAutomations(memoryDoc('{pas du json')).get(), { recaps: true, alerts: true, emptyClips: true, scan: true })
  assert.deepEqual(createClaudeAutomations(memoryDoc('{"alerts": false, "emptyClips": "non"}')).get(), { recaps: true, alerts: false, emptyClips: true, scan: true })
  assert.deepEqual(createClaudeAutomations(memoryDoc('{"scan": false}')).get().scan, false)
})

test('un interrupteur changé garde les autres', () => {
  const doc = memoryDoc()
  const store = createClaudeAutomations(doc)
  assert.deepEqual(store.set({ emptyClips: false, scan: true }), { recaps: true, alerts: true, emptyClips: false, scan: true })
  assert.deepEqual(store.set({ recaps: false }), { recaps: false, alerts: true, emptyClips: false, scan: true })
  assert.deepEqual(JSON.parse(doc.text() ?? ''), { recaps: false, alerts: true, emptyClips: false, scan: true })
})
