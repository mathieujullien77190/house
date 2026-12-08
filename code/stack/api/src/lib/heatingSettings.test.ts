import assert from 'node:assert/strict'
import { test } from 'node:test'
import { memoryDoc } from '../testing/helpers.ts'
import { BETA_GAP_SECONDS, BETA_MAX_MINUTES, betaMinutes, createHeatingSettings, DEFAULT_SETTINGS, HEATER_WATTS, mergeSettings, OFF_PEAK_END, OFF_PEAK_PRICE_KWH, OFF_PEAK_START, PEAK_PRICE_KWH } from './heatingSettings.ts'

test('les valeurs par défaut : 3 °C, 5 min, 20 min ; prix, heures creuses et puissance sont des constantes', () => {
  assert.equal(OFF_PEAK_PRICE_KWH, 0.1589)
  assert.equal(PEAK_PRICE_KWH, 0.2142)
  assert.equal(OFF_PEAK_START, '23:10')
  assert.equal(OFF_PEAK_END, '07:10')
  assert.equal(HEATER_WATTS, 2000)
  assert.deepEqual(DEFAULT_SETTINGS, {
    enabled: true,
    thresholdC: 3,
    minutes: 5,
    cooldownMinutes: 20,
    motionGuard: false,
    beta: false,
  })
})

test('le mode bêta : 1 minute par demi-degré sous le seuil, de 1 à 5 minutes, une chauffe possible toutes les 6 minutes', () => {
  assert.equal(BETA_GAP_SECONDS, 360)
  assert.equal(BETA_MAX_MINUTES, 5)
  assert.equal(betaMinutes(3, 2.9), 1)
  assert.equal(betaMinutes(3, 2.5), 1)
  assert.equal(betaMinutes(3, 2.4), 2)
  assert.equal(betaMinutes(3, 1), 4)
  assert.equal(betaMinutes(3, -10), 5)
  // au seuil ou au-dessus (jamais demandé par la règle) : la durée la plus courte
  assert.equal(betaMinutes(3, 3), 1)
  assert.equal(betaMinutes(3, 8), 1)
})

test('mergeSettings : une valeur absente garde l’ancienne, tout est accepté dans les bornes', () => {
  assert.deepEqual(mergeSettings({}, DEFAULT_SETTINGS), DEFAULT_SETTINGS)
  const next = mergeSettings(
    { enabled: false, thresholdC: -30, minutes: 10, cooldownMinutes: 10, motionGuard: true, beta: true },
    DEFAULT_SETTINGS,
  )
  assert.deepEqual(next, { enabled: false, thresholdC: -30, minutes: 10, cooldownMinutes: 10, motionGuard: true, beta: true })
  assert.deepEqual(mergeSettings({ minutes: 120, cooldownMinutes: 1440, thresholdC: 30 }, DEFAULT_SETTINGS), {
    ...DEFAULT_SETTINGS,
    minutes: 120,
    cooldownMinutes: 1440,
    thresholdC: 30,
  })
})

test('mergeSettings : refuse les valeurs hors bornes ou mal typées', () => {
  const bad: unknown[] = [
    null,
    [],
    'x',
    { enabled: 'oui' },
    { motionGuard: 'oui' },
    { motionGuard: 1 },
    { beta: 'oui' },
    { beta: 1 },
    { thresholdC: 31 },
    { thresholdC: -31 },
    { thresholdC: '3' },
    { thresholdC: Infinity },
    { minutes: 0 },
    { minutes: 121 },
    { minutes: 2.5 },
    { minutes: '5' },
    { cooldownMinutes: 1441 },
    { cooldownMinutes: 20.5 },
    { cooldownMinutes: '20' },
    { minutes: 30 },
    { cooldownMinutes: 4 },
  ]
  for (const body of bad) assert.equal(typeof mergeSettings(body, DEFAULT_SETTINGS), 'string', JSON.stringify(body))
})

test('mergeSettings : un prix, une heure ou une puissance envoyé est ignoré (constantes)', () => {
  assert.deepEqual(mergeSettings({ priceKwh: 1, peakPriceKwh: 2, offPeakStart: '01:00', offPeakEnd: '02:00', heaterWatts: 1 }, DEFAULT_SETTINGS), DEFAULT_SETTINGS)
})

test('le document : écriture, relecture, défauts si absent ou abîmé', () => {
  const doc = memoryDoc()
  const store = createHeatingSettings(doc)
  assert.deepEqual(store.get(), DEFAULT_SETTINGS)
  store.set({ ...DEFAULT_SETTINGS, thresholdC: 1 })
  assert.equal(store.get().thresholdC, 1)
  assert.equal(JSON.parse(doc.text() ?? '').thresholdC, 1)
  doc.write('{"minutes": 500}')
  assert.deepEqual(store.get(), DEFAULT_SETTINGS)
  doc.write('pas du json')
  assert.deepEqual(store.get(), DEFAULT_SETTINGS)
})

test('disable : la règle est désactivée, les autres réglages restent', () => {
  const store = createHeatingSettings(memoryDoc())
  store.set({ ...DEFAULT_SETTINGS, thresholdC: 1 })
  store.disable()
  assert.deepEqual(store.get(), { ...DEFAULT_SETTINGS, thresholdC: 1, enabled: false })
})
