import assert from 'node:assert/strict'
import type { spawn } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { createCastRecorder, PLAYLIST } from './castHls.ts'

const fakeSpawn = () => {
  const runs: { args: string[]; dir: string; process: EventEmitter; signals: string[] }[] = []
  const run = ((_command: string, args: string[]) => {
    const signals: string[] = []
    const process = Object.assign(new EventEmitter(), { kill: (signal: string) => void signals.push(signal) })
    runs.push({ args, dir: dirname(args.at(-1) as string), process, signals })
    return process
  }) as unknown as typeof spawn
  return { run, runs }
}

const list = (segments: number) => '#EXTM3U\n' + Array.from({ length: segments }, (_, n) => `#EXTINF:2,\nsegment${n}.ts\n`).join('')

test('ffmpeg réencode le flux de la caméra, sans son micro ; la liste attend trois segments ; l’arrêt efface tout', async () => {
  const { run, runs } = fakeSpawn()
  const recording = createCastRecorder({ sourceOf: (camera) => `http://go2rtc/${camera}`, spawn: run })('a')
  const [{ args, dir, signals }] = runs
  assert.equal(args[args.indexOf('-i') + 1], 'http://go2rtc/a')
  assert.equal(args.includes('0:a'), false)
  assert.equal(await recording.read('segment0.ts'), null)
  writeFileSync(join(dir, PLAYLIST), list(2))
  const pending = recording.read(PLAYLIST)
  setTimeout(() => writeFileSync(join(dir, PLAYLIST), list(3)), 50)
  assert.equal((await pending)?.toString('utf8'), list(3))
  writeFileSync(join(dir, 'segment0.ts'), 'image')
  assert.equal((await recording.read('segment0.ts'))?.toString('utf8'), 'image')
  recording.stop()
  assert.deepEqual(signals, ['SIGKILL'])
  assert.equal(existsSync(dir), false)
})

test('pas de liste : null au bout du délai, ou dès que ffmpeg s’arrête', async () => {
  const { run, runs } = fakeSpawn()
  const slow = createCastRecorder({ sourceOf: () => null, spawn: run, readyMs: 10 })('a')
  assert.equal(await slow.read(PLAYLIST), null)
  slow.stop()
  const dead = createCastRecorder({ sourceOf: () => null, spawn: run })('a')
  runs[1].process.emit('exit', 1)
  assert.equal(await dead.read(PLAYLIST), null)
  dead.stop()
})

test('sans réglage, le vrai ffmpeg : sans source (ou sans ffmpeg), pas de liste', async () => {
  const recording = createCastRecorder({ sourceOf: () => null })('a')
  assert.equal(await recording.read(PLAYLIST), null)
  recording.stop()
})
