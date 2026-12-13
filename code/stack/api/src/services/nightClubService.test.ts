import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { HueLight, HueSensor, HueState } from '../lib/hueClient.ts'
import { createNightClub, NIGHT_CLUB_FLAG, NIGHT_CLUB_LIGHT, NightClubNotReady } from './nightClubService.ts'

const PINK = { bri: 254, hue: 58000, sat: 230 }
const WHITE = { bri: 254, ct: 366 }

const setup = (light: Partial<HueLight['state']> | null, status = 0, flag = true) => {
  const calls: unknown[] = []
  const nightClub = createNightClub({
    sensors: async (): Promise<Record<string, HueSensor>> => (flag ? { '63': { name: NIGHT_CLUB_FLAG, type: 'CLIPGenericStatus', state: { status }, config: {} } as HueSensor } : {}),
    lights: async (): Promise<Record<string, HueLight>> => (light ? { [NIGHT_CLUB_LIGHT]: { name: 'Entrée dehors', state: light } as HueLight } : {}),
    setLight: async (id, state: HueState) => void calls.push([id, state]),
    setSensorStatus: async (id, value) => void calls.push([`témoin ${id}`, value]),
  })
  return { nightClub, calls }
}

test('le témoin dit si le mode est actif ; absent du pont : erreur', async () => {
  assert.deepEqual(await setup({ on: false }, 1).nightClub.get(), { enabled: true })
  assert.deepEqual(await setup(null).nightClub.get(), { enabled: false })
  await assert.rejects(setup({ on: false }, 0, false).nightClub.get(), NightClubNotReady)
})

test('activé : le témoin d’abord, puis le rose si la lampe est allumée ; éteinte, elle le reste', async () => {
  const lit = setup({ on: true })
  assert.deepEqual(await lit.nightClub.setEnabled(true), { enabled: true })
  assert.deepEqual(lit.calls, [
    ['témoin 63', 1],
    [NIGHT_CLUB_LIGHT, PINK],
  ])
  const off = setup({ on: false })
  await off.nightClub.setEnabled(true)
  assert.deepEqual(off.calls, [['témoin 63', 1]])
})

test('coupé : le blanc ; éteinte avec du rose en mémoire, un bref allumage le lui rend', async () => {
  const lit = setup({ on: true })
  await lit.nightClub.setEnabled(false)
  assert.deepEqual(lit.calls, [
    ['témoin 63', 0],
    [NIGHT_CLUB_LIGHT, WHITE],
  ])
  const pink = setup({ on: false, hue: 58000, sat: 230 })
  await pink.nightClub.setEnabled(false)
  assert.deepEqual(pink.calls, [
    ['témoin 63', 0],
    [NIGHT_CLUB_LIGHT, { on: true, ...WHITE }],
    [NIGHT_CLUB_LIGHT, { on: false }],
  ])
  for (const state of [{ on: false, colormode: 'ct', hue: 58000, sat: 230 }, { on: false, hue: 100, sat: 230 }, { on: false, hue: 58000 }, { on: false }]) {
    const white = setup(state)
    await white.nightClub.setEnabled(false)
    assert.deepEqual(white.calls, [['témoin 63', 0]])
  }
})
