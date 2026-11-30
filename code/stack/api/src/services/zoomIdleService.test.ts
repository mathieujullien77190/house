import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { createZoomIdle, IDLE_MS } from './zoomIdleService.ts'

const setup = (cameras = ['pommier', 'portail']) => {
  const clock = { now: 0 }
  const positions = new Map<string, number>([
    ['pommier', 12],
    ['portail', 0],
  ])
  const state = { fail: false, gate: null as Promise<void> | null }
  const counts = new Map<string, number>()
  const left = new Map<string, number>()
  const reads: string[] = []
  const sets: string[] = []
  const logs: string[] = []
  const idle = createZoomIdle({
    cameras,
    zoom: {
      get: async (camera) => {
        reads.push(camera)
        if (state.gate) await state.gate
        if (state.fail) throw new Error('muette')
        return { pos: positions.get(camera) ?? 0, min: 0, max: 28, paused: false }
      },
      set: async (camera, pos) => {
        sets.push(`${camera} ${pos}`)
        positions.set(camera, pos)
        return { pos, min: 0, max: 28, paused: false }
      },
    },
    viewers: { count: (camera) => counts.get(camera) ?? 0, lastLeft: (camera) => left.get(camera) ?? null },
    log: (message) => void logs.push(message),
    now: () => clock.now,
  })
  return { idle, clock, positions, state, counts, left, reads, sets, logs }
}

test('personne devant le direct depuis 5 min : la caméra zoomée revient à ×1, celle au grand angle ne bouge pas', async () => {
  const { idle, clock, reads, sets, logs } = setup()
  clock.now = IDLE_MS - 1
  await idle.tick()
  assert.deepEqual(reads, [])
  clock.now = IDLE_MS
  await idle.tick()
  assert.deepEqual(reads, ['pommier', 'portail'])
  assert.deepEqual(sets, ['pommier 0'])
  assert.deepEqual(logs, ['zoom pommier : personne ne regarde depuis 5 min, retour au grand angle'])
  // Lue à l'instant : pas relue avant 5 min.
  clock.now = IDLE_MS + 1000
  await idle.tick()
  assert.equal(reads.length, 2)
})

test('un direct ouvert, un direct fermé depuis peu ou un réglage récent du zoom repoussent le retour', async () => {
  const { idle, clock, counts, left, reads } = setup(['pommier'])
  clock.now = IDLE_MS
  counts.set('pommier', 1)
  await idle.tick()
  assert.deepEqual(reads, [])
  counts.delete('pommier')
  left.set('pommier', IDLE_MS - 1000)
  await idle.tick()
  assert.deepEqual(reads, [])
  clock.now = 2 * IDLE_MS
  idle.onSet('pommier')
  await idle.tick()
  assert.deepEqual(reads, [])
  clock.now = 3 * IDLE_MS
  await idle.tick()
  assert.deepEqual(reads, ['pommier'])
})

test('une caméra muette : une ligne au début de la panne, une à la fin, jamais l’erreur', async () => {
  const { idle, clock, state, logs } = setup(['portail'])
  state.fail = true
  clock.now = IDLE_MS
  await idle.tick()
  clock.now = 2 * IDLE_MS
  await idle.tick()
  assert.deepEqual(logs, ['zoom portail : la caméra ne répond pas, retour au grand angle impossible'])
  state.fail = false
  clock.now = 3 * IDLE_MS
  await idle.tick()
  assert.deepEqual(logs, [
    'zoom portail : la caméra ne répond pas, retour au grand angle impossible',
    'zoom portail : la caméra répond de nouveau, retour au grand angle possible',
  ])
})

test('une lecture en cours n’est pas doublée', async () => {
  const { idle, clock, state, reads } = setup(['pommier'])
  let release = () => {}
  state.gate = new Promise<void>((resolve) => {
    release = resolve
  })
  clock.now = IDLE_MS
  const first = idle.tick()
  // Le délai écoulé, la caméra est occupée : le second tour passe sans la relire.
  clock.now = 3 * IDLE_MS
  await idle.tick()
  release()
  await first
  assert.deepEqual(reads, ['pommier'])
})

test('start : un tour toutes les 30 s, l’arrêt le coupe ; sans options, l’heure de la machine et la console', async (t: TestContext) => {
  t.mock.timers.enable({ apis: ['setInterval', 'Date'] })
  const reads: string[] = []
  const logged = t.mock.method(console, 'log', () => undefined)
  const idle = createZoomIdle({
    cameras: ['pommier'],
    zoom: {
      get: async (camera) => {
        reads.push(camera)
        return { pos: 3, min: 0, max: 28, paused: false }
      },
      set: async (_camera, pos) => ({ pos, min: 0, max: 28, paused: false }),
    },
    viewers: { count: () => 0, lastLeft: () => null },
  })
  const stop = idle.start()
  t.mock.timers.tick(IDLE_MS)
  for (let i = 0; i < 5; i += 1) await Promise.resolve()
  assert.deepEqual(reads, ['pommier'])
  assert.equal(logged.mock.callCount(), 1)
  stop()
  t.mock.timers.tick(2 * IDLE_MS)
  await Promise.resolve()
  assert.deepEqual(reads, ['pommier'])
})
