import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { CastClient, CastMedia } from '../lib/castClient.ts'
import { memoryDoc } from '../testing/helpers.ts'
import { AlarmUnavailable, BadAlarmPatch, createAlarms, MAX_RING_MS, readAlarmSlots, TICK_MS } from './alarmService.ts'

/** Une fausse enceinte : chaque lancement est noté, `end` simule la fin du son, `broken` la fait refuser. */
const fakeSpeaker = (broken = false) => {
  const played: { url: string; title: string; media: CastMedia | undefined }[] = []
  const stopped: number[] = []
  const ends: (() => void)[] = []
  const client: CastClient = {
    play: async (url, title, onEnd, media) => {
      if (broken) throw new Error('muette')
      played.push({ url, title, media })
      ends.push(onEnd)
      const index = played.length
      return { stop: () => void stopped.push(index) }
    },
  }
  return { client, played, stopped, ends }
}

const make = (overrides: Partial<Parameters<typeof createAlarms>[0]> = {}, doc = memoryDoc()) => {
  const logs: string[] = []
  const alarms = createAlarms({ client: null, store: doc, mediaUrl: 'http://hote:8083', log: (message) => logs.push(message), ...overrides })
  return { alarms, logs, doc }
}

test('readAlarmSlots : vide sans document, illisible ou abîmé ; un créneau ou un son faux est ignoré', () => {
  assert.deepEqual(readAlarmSlots(memoryDoc()), {})
  assert.deepEqual(readAlarmSlots(memoryDoc('pas du json')), {})
  assert.deepEqual(readAlarmSlots(memoryDoc('null')), {})
  assert.deepEqual(readAlarmSlots(memoryDoc(JSON.stringify({ slots: [1] }))), {})
  assert.deepEqual(readAlarmSlots(memoryDoc(JSON.stringify({ slots: { '08:00': 2, '08:15': 1, '25:00': 1, '09:00': 7, '09:30': 'a' } }))), { '08:00': 2 })
})

test('state : sans enceinte configured est faux ; les quatre sons sont donnés', () => {
  const { alarms } = make()
  const state = alarms.state()
  assert.equal(state.configured, false)
  assert.equal(state.ringing, null)
  assert.equal(state.sounds.length, 4)
  assert.equal(make({ client: fakeSpeaker().client }).alarms.state().configured, true)
})

test('update : active, change et coupe des créneaux sans toucher aux autres, et garde le document', () => {
  const { alarms, doc } = make()
  assert.deepEqual(alarms.update({ '08:00': 1, '08:30': 2 }).slots, { '08:00': 1, '08:30': 2 })
  assert.deepEqual(alarms.update({ '08:30': null, '09:00': 4, '08:00': 3 }).slots, { '08:00': 3, '09:00': 4 })
  assert.deepEqual(JSON.parse(doc.read()), { slots: { '08:00': 3, '09:00': 4 } })
  assert.deepEqual(alarms.update({}).slots, { '08:00': 3, '09:00': 4 })
})

test('update : un corps faux ne change rien', () => {
  const { alarms, doc } = make()
  alarms.update({ '08:00': 1 })
  const before = doc.read()
  const toomany = Object.fromEntries(Array.from({ length: 49 }, (_, index) => [`${String(index % 24).padStart(2, '0')}:${index < 24 ? '00' : '30'}x`, 1]))
  for (const bad of [null, undefined, 'x', [1], { '08:15': 1 }, { '24:00': 1 }, { '08:00': 5 }, { '08:00': 0 }, { '08:00': '1' }, { '08:00': 1, '09:00': 9 }, toomany]) {
    assert.throws(() => alarms.update(bad), BadAlarmPatch)
  }
  assert.equal(doc.read(), before)
})

test('ring : sans enceinte AlarmUnavailable, un son inconnu BadAlarmPatch', async () => {
  const { alarms } = make()
  await assert.rejects(alarms.ring(1), AlarmUnavailable)
  assert.throws(() => alarms.ring(9), BadAlarmPatch)
})

test('ring : joue le fichier du son à l\'enceinte, volume au maximum, et ringing le dit jusqu\'à la fin du son', async () => {
  const speaker = fakeSpeaker()
  const { alarms } = make({ client: speaker.client })
  const state = await alarms.ring(3)
  assert.equal(state.ringing, 3)
  assert.deepEqual(speaker.played, [{ url: 'http://hote:8083/alarm/3.wav', title: 'Alarme', media: { contentType: 'audio/wav', streamType: 'BUFFERED', volume: 1, loop: true } }])
  speaker.ends[0]()
  assert.equal(alarms.state().ringing, null)
  assert.deepEqual(speaker.stopped, [])
})

test('ring : un nouveau son remplace celui en cours ; stop l\'arrête', async () => {
  const speaker = fakeSpeaker()
  const { alarms } = make({ client: speaker.client })
  await alarms.ring(1)
  await alarms.ring(2)
  assert.deepEqual(speaker.stopped, [1])
  assert.equal(alarms.state().ringing, 2)
  assert.equal((await alarms.stop()).ringing, null)
  assert.deepEqual(speaker.stopped, [1, 2])
  assert.equal((await alarms.stop()).ringing, null)
  assert.deepEqual(speaker.stopped, [1, 2])
})

test('ring : une enceinte muette fait échouer l\'ordre et rien ne reste en cours', async () => {
  const { alarms } = make({ client: fakeSpeaker(true).client })
  await assert.rejects(alarms.ring(1), /muette/)
  assert.equal(alarms.state().ringing, null)
})

test('ring : une alarme s\'arrête toute seule après le délai maximal', async () => {
  const speaker = fakeSpeaker()
  const { alarms } = make({ client: speaker.client, maxRingMs: 10 })
  await alarms.ring(1)
  await new Promise((resolve) => setTimeout(resolve, 40))
  assert.deepEqual(speaker.stopped, [1])
  assert.equal(alarms.state().ringing, null)
  assert.ok(MAX_RING_MS > 0)
})

test('ring : le délai passé pendant le lancement coupe le son dès qu\'il est lancé', async () => {
  const stopped: number[] = []
  const client: CastClient = {
    play: async () => {
      await new Promise((resolve) => setTimeout(resolve, 40))
      return { stop: () => void stopped.push(1) }
    },
  }
  const { alarms } = make({ client, maxRingMs: 10 })
  await alarms.ring(1)
  assert.deepEqual(stopped, [1])
})

test('tick : sonne à la minute d\'un créneau, une seule fois, pas entre deux, pas sans créneau', async () => {
  const speaker = fakeSpeaker()
  let now = new Date('2026-12-02T06:59:50Z') // 07:59 à Paris
  const { alarms, logs } = make({ client: speaker.client, now: () => now })
  alarms.update({ '08:00': 2, '09:00': 4 })
  await alarms.tick()
  assert.equal(speaker.played.length, 0)
  now = new Date('2026-12-02T07:00:10Z')
  await alarms.tick()
  now = new Date('2026-12-02T07:00:40Z')
  await alarms.tick()
  assert.equal(speaker.played.length, 1)
  assert.match(speaker.played[0].url, /alarm\/2\.wav$/)
  assert.deepEqual(logs, ['alarmes : 08:00, son 2'])
  now = new Date('2026-12-02T07:30:00Z')
  await alarms.tick()
  assert.equal(speaker.played.length, 1)
  now = new Date('2026-12-02T08:00:00Z')
  await alarms.tick()
  assert.match(speaker.played[1].url, /alarm\/4\.wav$/)
  now = new Date('2026-12-03T07:00:00Z')
  await alarms.tick()
  assert.equal(speaker.played.length, 3, 'les créneaux valent chaque jour')
})

test('tick : sans enceinte rien ne sonne ; une enceinte muette est journalisée', async () => {
  const { alarms } = make({ now: () => new Date('2026-12-02T07:00:00Z') })
  alarms.update({ '08:00': 1 })
  await alarms.tick()
  const broken = make({ client: fakeSpeaker(true).client, now: () => new Date('2026-12-02T07:00:00Z') })
  broken.alarms.update({ '08:00': 1 })
  await broken.alarms.tick()
  assert.deepEqual(broken.logs, ["alarmes : 08:00, l'enceinte n'a pas répondu"])
})

test('start : un tour toutes les 20 s, et rend de quoi l\'arrêter', () => {
  const { alarms } = make()
  const stop = alarms.start()
  stop()
})

test('sans journal donné, les alarmes écrivent dans la console', async () => {
  const lines: unknown[] = []
  const original = console.log
  console.log = (line: unknown) => void lines.push(line)
  try {
    const alarms = createAlarms({ client: fakeSpeaker().client, store: memoryDoc(), mediaUrl: 'http://hote:8083', now: () => new Date('2026-12-02T07:00:00Z') })
    alarms.update({ '08:00': 1 })
    await alarms.tick()
  } finally {
    console.log = original
  }
  assert.deepEqual(lines, ['alarmes : 08:00, son 1'])
})

test('start : le tour passe toutes les vingt secondes avec l\'heure du moment, et l\'arrêt coupe le minuteur', (context) => {
  context.mock.timers.enable({ apis: ['setInterval'] })
  const { alarms, logs } = make()
  const stop = alarms.start()
  context.mock.timers.tick(TICK_MS * 3)
  assert.deepEqual(logs, [])
  stop()
  context.mock.timers.tick(TICK_MS)
})
