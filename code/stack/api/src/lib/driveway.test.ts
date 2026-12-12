import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import type { spawn } from 'node:child_process'
import { test } from 'node:test'
import { correlation, drivewayRegion, EMPTY_DRIVEWAY_SEED, REGION_SIZE, spread } from './driveway.ts'

interface Fake {
  run: typeof spawn
  input: Buffer[]
  args: string[]
}

/** Un faux ffmpeg : rend `output` en deux morceaux puis se ferme (ou échoue à démarrer). */
const fakeFfmpeg = (output: Uint8Array, mode: 'close' | 'error' = 'close'): Fake => {
  const fake: Fake = { input: [], args: [], run: undefined as unknown as typeof spawn }
  fake.run = ((_command: string, args: string[]) => {
    fake.args = args
    const child = new EventEmitter() as EventEmitter & { stdout: EventEmitter; stdin: EventEmitter & { end: (data: Buffer) => void } }
    child.stdout = new EventEmitter()
    child.stdin = Object.assign(new EventEmitter(), {
      end: (data: Buffer) => {
        fake.input.push(data)
        child.stdin.emit('error', new Error('EPIPE'))
        setImmediate(() => {
          if (mode === 'error') return void child.emit('error', new Error('ENOENT'))
          const half = Math.floor(output.length / 2)
          child.stdout.emit('data', Buffer.from(output.subarray(0, half)))
          child.stdout.emit('data', Buffer.from(output.subarray(half)))
          child.emit('close', 0)
        })
      },
    })
    return child
  }) as unknown as typeof spawn
  return fake
}

const ramp = (): Uint8Array => Uint8Array.from({ length: REGION_SIZE }, (_, i) => i % 256)

test('la graine de l’allée vide a la taille de la zone', () => {
  assert.equal(Buffer.from(EMPTY_DRIVEWAY_SEED, 'base64').length, REGION_SIZE)
})

test('la zone : l’image est envoyée à ffmpeg, les pixels rendus entiers', async () => {
  const fake = fakeFfmpeg(ramp())
  const pixels = await drivewayRegion(Buffer.from('jpeg'), fake.run)
  assert.deepEqual(pixels, ramp())
  assert.equal(fake.input[0]?.toString(), 'jpeg')
  assert.ok(fake.args.includes('rawvideo'))
})

test('la zone : taille fausse, image unie ou ffmpeg absent = null', async () => {
  assert.equal(await drivewayRegion(Buffer.from('x'), fakeFfmpeg(new Uint8Array(10)).run), null)
  assert.equal(await drivewayRegion(Buffer.from('x'), fakeFfmpeg(new Uint8Array(REGION_SIZE).fill(7)).run), null)
  assert.equal(await drivewayRegion(Buffer.from('x'), fakeFfmpeg(ramp(), 'error').run), null)
})

test('écart-type et corrélation', () => {
  assert.equal(spread([5, 5, 5]), 0)
  assert.equal(spread([0, 2]), 1)
  assert.equal(correlation([1, 2, 3], [2, 4, 6]), 1)
  assert.equal(correlation([1, 2, 3], [3, 2, 1]), -1)
  assert.equal(correlation([1, 1, 1], [1, 2, 3]), 0)
  assert.equal(correlation([1, 2, 3], [4, 4, 4]), 0)
})
