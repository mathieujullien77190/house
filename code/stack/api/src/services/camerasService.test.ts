import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createCamerasService } from './camerasService.ts'

const streams = [
  { camera: 'a', url: 'u', orientation: 'portrait' as const, motion: true },
  { camera: 'b', url: 'v', motion: true },
  { camera: 'c', url: 'w', motion: false },
  { camera: 'd', url: 'x' },
]
const images = [{ camera: 'a', url: 'i' }]
const repository = { liveStreams: () => streams, lastImages: () => images }

test('le service rend ce que le dépôt lui donne ; la détection est dite arrêtée pendant la pause du zoom', () => {
  const service = createCamerasService(repository, (camera) => camera === 'b')
  assert.deepEqual(
    service.liveStreams().map((row) => [row.camera, row.motion]),
    [
      ['a', true],
      ['b', false],
      ['c', false],
      ['d', false],
    ],
  )
  assert.equal(service.liveStreams()[0].orientation, 'portrait')
  assert.equal(service.lastImages(), images)
})

test('sans pause du zoom : la détection telle que House Sync la dit', () => {
  assert.deepEqual(
    createCamerasService(repository)
      .liveStreams()
      .map((row) => row.motion),
    [true, true, false, false],
  )
})
