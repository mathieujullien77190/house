import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { createClaudeAutomations } from './claudeAutomations.ts'

test('tout est activé par défaut, et pour un document abîmé ou une valeur manquante', () => {
  assert.deepEqual(createClaudeAutomations(memoryDoc()).get(), { recaps: true, alerts: true, emptyClips: true })
  assert.deepEqual(createClaudeAutomations(memoryDoc('{pas du json')).get(), { recaps: true, alerts: true, emptyClips: true })
  assert.deepEqual(createClaudeAutomations(memoryDoc('{"alerts": false, "emptyClips": "non"}')).get(), { recaps: true, alerts: false, emptyClips: true })
})

test('un interrupteur changé garde les autres', () => {
  const doc = memoryDoc()
  const store = createClaudeAutomations(doc)
  assert.deepEqual(store.set({ emptyClips: false }), { recaps: true, alerts: true, emptyClips: false })
  assert.deepEqual(store.set({ recaps: false }), { recaps: false, alerts: true, emptyClips: false })
  assert.deepEqual(JSON.parse(doc.text() ?? ''), { recaps: false, alerts: true, emptyClips: false })
})
