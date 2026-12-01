import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadConfig } from './config.ts'

test('loadConfig lit LABEL_DELAY_SECONDS (60 s par défaut)', () => {
  assert.equal(loadConfig({}).labelDelaySeconds, 60)
  assert.equal(loadConfig({ LABEL_DELAY_SECONDS: '30' }).labelDelaySeconds, 30)
})
