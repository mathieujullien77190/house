import { describe, expect, it } from 'vitest'
import type { CameraSetting } from '@/components/SettingsSection'
import { nextRunText } from '@/components/SunsetLights'
import type { SunsetLightsSettings } from '@/components/SunsetLights'
import { AUTOMATIONS, COUNT_TEXT, SERVICES } from './constants'
import { buildGroups, liveText } from './helpers'
import type { Automation, LiveSources } from './types'

const camera = (camera: string, patch: Partial<CameraSetting> = {}): CameraSetting => ({
  camera,
  clips_mode: 'always',
  orientation: 'landscape',
  live_fps: 25,
  light_fps: 10,
  live_fps_mobile: 25,
  light_fps_mobile: 5,
  motion_sensitivity: 3,
  motion_min_seconds: 1,
  snapshot_seconds: 60,
  clip_retention_days: 15,
  guest_fps: 2,
  foliage_zones: 0,
  streak_zones: 0,
  streak_height: 10,
  ...patch,
})

const sunset = (patch: Partial<SunsetLightsSettings> = {}): SunsetLightsSettings => ({ enabled: true, lights: ['1'], offset_minutes: 0, next_run: null, catch_up_minutes: 30, ...patch })

const withCameras = (cameras: CameraSetting[] | null): LiveSources => ({ cameras, sunset: null })

describe('liveText', () => {
  it('l’allumage au coucher du soleil : coupé, activé, activé avec la prochaine heure ; rien sans lecture', () => {
    expect(liveText('sunset', { cameras: null, sunset: null })).toBeNull()
    expect(liveText('sunset', { cameras: null, sunset: sunset({ enabled: false }) })).toBe('Coupé')
    expect(liveText('sunset', { cameras: null, sunset: sunset() })).toBe('Activé')
    const next = '2026-11-30T16:10:00Z'
    expect(liveText('sunset', { cameras: null, sunset: sunset({ next_run: next }) })).toBe(`Activé · prochain : ${nextRunText(next)}`)
  })

  it('rien sans réglages des caméras, ou sans caméra', () => {
    expect(liveText('clips', withCameras(null))).toBeNull()
    expect(liveText('clips', withCameras([]))).toBeNull()
  })

  it('une valeur par caméra : clips, détection, cadence, images, durée de garde', () => {
    const cameras = [camera('a'), camera('b', { clips_mode: 'night', motion_sensitivity: 5, motion_min_seconds: 4, live_fps: 12, light_fps: 3, snapshot_seconds: 120, clip_retention_days: 30 })]
    const sources = withCameras(cameras)
    expect(liveText('clips', sources)).toBe('a : toujours · b : la nuit')
    expect(liveText('sensitivity', sources)).toBe('a : 3/5, 1 s · b : 5/5, 4 s')
    expect(liveText('fps', sources)).toBe('a : 25/10 i/s · b : 12/3 i/s')
    expect(liveText('snapshots', sources)).toBe('a : 60 s · b : 120 s')
    expect(liveText('retention', sources)).toBe('a : 15 j · b : 30 j')
  })

  it('les caméras où une option est activée, sinon « Coupé partout »', () => {
    expect(liveText('link', withCameras([camera('a')]))).toBe('Coupé partout')
    expect(liveText('link', withCameras([camera('a', { link_mode: 'on' }), camera('b', { link_mode: 'on' })]))).toBe('Activé : a, b')
    expect(liveText('eyes', withCameras([camera('a', { eyes_mode: 'on' }), camera('b')]))).toBe('Activé : a')
    expect(liveText('labels', withCameras([camera('a', { foliage_zones: 3 }), camera('b', { streak_zones: 2 }), camera('c')]))).toBe('Activé : a, b')
  })

  it('pluie, brouillard et vent : le mode activé, plus les caméras où il agit en ce moment', () => {
    const cameras = [camera('a', { rain_mode: 'on', rain_now: 'heavy' }), camera('b', { rain_mode: 'on', fog_mode: 'on', rain_now: 'fog' }), camera('c', { wind_mode: 'on', rain_now: 'wind' }), camera('d', { rain_now: 'off' }), camera('e')]
    expect(liveText('rain', withCameras(cameras))).toBe('Activé : a, b · en cours : a (forte pluie)')
    expect(liveText('fog', withCameras(cameras))).toBe('Activé : b · en cours : b (brouillard)')
    expect(liveText('wind', withCameras(cameras))).toBe('Activé : c · en cours : c (vent)')
    expect(liveText('rain', withCameras([camera('a', { rain_mode: 'on', rain_now: 'rain' })]))).toBe('Activé : a · en cours : a (pluie)')
    expect(liveText('wind', withCameras([camera('a')]))).toBe('Coupé partout')
  })
})

describe('buildGroups', () => {
  it('un groupe par service, dans l’ordre, chaque ligne avec son état (null sans réglage en direct)', () => {
    const groups = buildGroups(withCameras([camera('a')]))
    expect(groups.map((group) => group.service)).toEqual(SERVICES.map((entry) => entry.service).filter((service) => AUTOMATIONS.some((automation) => automation.service === service)))
    const rows = groups.flatMap((group) => group.rows)
    expect(rows).toHaveLength(AUTOMATIONS.length)
    expect(rows.find((row) => row.live === 'clips')?.state).toBe('a : toujours')
    expect(rows.find((row) => row.live === undefined)?.state).toBeNull()
  })

  it('un service sans automatisation n’a pas de groupe', () => {
    const only: Automation[] = [{ id: 'x', name: 'X', what: 'fait x', when: 'toujours', service: 'api', source: 'api/src/x.ts' }]
    const groups = buildGroups(withCameras(null), only)
    expect(groups.map((group) => [group.service, group.rows.map((row) => row.state)])).toEqual([['api', [null]]])
  })
})

describe('COUNT_TEXT', () => {
  it('singulier et pluriel', () => {
    expect(COUNT_TEXT(1)).toBe('1 automatisation')
    expect(COUNT_TEXT(3)).toBe('3 automatisations')
  })
})
