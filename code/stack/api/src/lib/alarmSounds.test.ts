import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ALARM_SOUNDS, isSoundId, SAMPLE_RATE, soundOf } from './alarmSounds.ts'

test('cinq sons nommés, reconnus par isSoundId', () => {
  assert.deepEqual(
    ALARM_SOUNDS.map((sound) => sound.id),
    [1, 2, 3, 4, 5],
  )
  assert.ok(ALARM_SOUNDS.every((sound) => sound.name.length > 0))
  assert.deepEqual([1, 5, 0, 6, '1', null].map(isSoundId), [true, true, false, false, false, false])
})

test('chaque son est un WAV 16 bits mono de quelques secondes, gardé après le premier calcul', () => {
  for (const { id } of ALARM_SOUNDS) {
    const wav = soundOf(id)
    assert.ok(wav)
    assert.equal(wav.toString('ascii', 0, 4), 'RIFF')
    assert.equal(wav.toString('ascii', 8, 12), 'WAVE')
    assert.equal(wav.readUInt16LE(22), 1, 'mono')
    assert.equal(wav.readUInt32LE(24), SAMPLE_RATE)
    assert.equal(wav.readUInt16LE(34), 16)
    assert.equal(wav.readUInt32LE(40), wav.length - 44)
    const seconds = (wav.length - 44) / (SAMPLE_RATE * 2)
    assert.ok(seconds >= 3 && seconds <= 10, `son ${id} : ${seconds} s`)
    let peak = 0
    for (let at = 44; at < wav.length; at += 2) peak = Math.max(peak, Math.abs(wav.readInt16LE(at)))
    assert.ok(peak > 10_000 && peak < 32_767, `son ${id} : crête ${peak}`)
    assert.equal(soundOf(id), wav)
  }
})

test('un son inconnu : null', () => {
  assert.equal(soundOf(9), null)
})
