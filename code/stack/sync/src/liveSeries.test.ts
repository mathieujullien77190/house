import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLiveSeries, LIVE_SECONDS } from './liveSeries.ts'

test('garde une heure de puissances ; somme les appareils ; aucune mesure, aucun point', () => {
  let now = 1_000_000
  let rack: number | null = 40
  const series = createLiveSeries(
    { rack: () => rack, cameras: () => new Map([['a', 3], ['b', 4]]), lamps: () => new Map(), machine: () => null, ac: () => new Map(), heating: () => null, fridge: () => 0, desk: () => null, washer: () => null, tv: () => null },
    () => now,
  )
  assert.deepEqual(series.read(), [])
  series.record()
  assert.deepEqual(series.read(), [{ source: 'rack', at: 1000, watts: 40 }, { source: 'cameras', at: 1000, watts: 7 }, { source: 'fridge', at: 1000, watts: 0 }])
  rack = null
  now += LIVE_SECONDS * 1000
  series.record()
  assert.deepEqual(series.read().map((point) => [point.source, point.at]), [['cameras', 4600], ['fridge', 4600]])
})
