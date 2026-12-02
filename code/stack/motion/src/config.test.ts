import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadConfig } from './config.ts'

test('loadConfig lit MERGE_DELAY_MINUTES (30 min) et MAX_MERGED_SECONDS (10 min)', () => {
  assert.equal(loadConfig({}).mergeDelaySeconds, 1800)
  assert.equal(loadConfig({ MERGE_DELAY_MINUTES: '10' }).mergeDelaySeconds, 600)
  assert.equal(loadConfig({}).maxMergedSeconds, 600)
  assert.equal(loadConfig({ MAX_MERGED_SECONDS: '300' }).maxMergedSeconds, 300)
})

test('loadConfig lit LABEL_DELAY_SECONDS (60 s par défaut)', () => {
  assert.equal(loadConfig({}).labelDelaySeconds, 60)
  assert.equal(loadConfig({ LABEL_DELAY_SECONDS: '30' }).labelDelaySeconds, 30)
})
