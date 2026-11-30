import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import Automations from '@/components/Automations'
import type { CameraSetting } from '@/components/SettingsSection'
import { INTRO_TEXT } from './constants'

vi.mock('@/lib/api', () => ({ fetchSettings: vi.fn(), fetchSunsetLights: vi.fn() }))
const m = vi.mocked(api)

const setting: CameraSetting = {
  camera: 'voliere-toit',
  clips_mode: 'night',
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
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('Automations', () => {
  it('montre le catalogue puis l’état lu, et relit à chaque rafraîchissement', async () => {
    m.fetchSettings.mockResolvedValue([setting])
    m.fetchSunsetLights.mockResolvedValue({ enabled: false, lights: [], offset_minutes: 0, next_run: null, catch_up_minutes: 30 })
    const { rerender } = render(<Automations refreshTick={0} />)
    expect(screen.getByText(INTRO_TEXT)).toBeTruthy()
    expect(await screen.findByText('voliere-toit : la nuit')).toBeTruthy()
    expect(screen.getByText('Coupé')).toBeTruthy()
    rerender(<Automations refreshTick={1} />)
    await act(async () => undefined)
    expect(m.fetchSettings).toHaveBeenCalledTimes(2)
    expect(m.fetchSunsetLights).toHaveBeenCalledTimes(2)
  })

  it('des lectures ratées laissent seulement l’état vide', async () => {
    m.fetchSettings.mockRejectedValue(new Error('x'))
    m.fetchSunsetLights.mockRejectedValue(new Error('x'))
    render(<Automations refreshTick={0} />)
    await act(async () => undefined)
    expect(screen.getByText(INTRO_TEXT)).toBeTruthy()
    expect(screen.queryByText('Coupé')).toBeNull()
  })

  it('une réponse qui arrive après le démontage est ignorée', async () => {
    let answer: (value: CameraSetting[]) => void = () => undefined
    m.fetchSettings.mockReturnValue(new Promise((done) => (answer = done)))
    m.fetchSunsetLights.mockRejectedValue(new Error('x'))
    const { unmount } = render(<Automations refreshTick={0} />)
    unmount()
    await act(async () => answer([setting]))
    expect(screen.queryByText('voliere-toit : la nuit')).toBeNull()
  })
})
