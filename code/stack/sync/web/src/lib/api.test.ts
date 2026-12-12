import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ApiError,
  fetchClips,
  fetchDocker,
  fetchLanAccess,
  fetchHeatingEnergy,
  fetchHue,
  fetchNetwork,
  fetchOverview,
  fetchCameraEnergy,
  fetchLampEnergy,
  fetchMachineEnergy,
  fetchAcEnergy,
  fetchRackEnergy,
  fetchFridgeEnergy,
  fetchDeskEnergy,
  fetchWasherEnergy,
  fetchTvEnergy,
  fetchEnergySeries,
  fetchEnergyLive,
  fetchIntrusionAlert,
  fetchSunsetLights,
  fetchServos,
  fetchSettings,
  fetchSpecs,
  fetchSystem,
  fetchTemperatures,
  fetchTable,
  fileUrl,
  isLoginRequired,
  login,
  logout,
  saveLanAccess,
  resetIntrusionAlert,
  saveSunsetLights,
  saveServos,
  saveSetting,
  testServo,
} from './api'

const fetchMock = vi.fn()
const answer = (body: unknown, status = 200) => fetchMock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }))
const lastCall = () => fetchMock.mock.calls.at(-1) as [string, RequestInit | undefined]

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

describe('erreurs', () => {
  it('ApiError garde son code ; seule une 401 demande la connexion', () => {
    const error = new ApiError(500, 'boum')
    expect(error.status).toBe(500)
    expect(error.message).toBe('boum')
    expect(isLoginRequired(new ApiError(401, 'x'))).toBe(true)
    expect(isLoginRequired(error)).toBe(false)
    expect(isLoginRequired(new Error('x'))).toBe(false)
  })

  it('une lecture refusée : 401 = connexion requise, autre code = message avec l’adresse', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }))
    await expect(fetchSettings()).rejects.toMatchObject({ status: 401, message: 'connexion requise' })
    fetchMock.mockResolvedValueOnce(new Response('', { status: 500 }))
    await expect(fetchSettings()).rejects.toMatchObject({ status: 500, message: '/api/settings : HTTP 500' })
  })
})

describe('session', () => {
  it('login envoie la clé en JSON', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }))
    await login('ma-cle')
    expect(lastCall()).toEqual(['/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"key":"ma-cle"}' }])
  })

  it('login : clé refusée, ou autre erreur', async () => {
    fetchMock.mockResolvedValueOnce(new Response('', { status: 401 }))
    await expect(login('x')).rejects.toMatchObject({ status: 401, message: 'clé refusée' })
    fetchMock.mockResolvedValueOnce(new Response('', { status: 429 }))
    await expect(login('x')).rejects.toMatchObject({ status: 429, message: 'connexion : HTTP 429' })
  })

  it('logout ferme la session', async () => {
    fetchMock.mockResolvedValueOnce(new Response('{}'))
    await logout()
    expect(lastCall()).toEqual(['/logout', { method: 'POST' }])
  })
})

describe('lectures', () => {
  it.each([
    ['fetchSettings', fetchSettings, '/api/settings'],
    ['fetchServos', fetchServos, '/api/servos'],
    ['fetchLanAccess', fetchLanAccess, '/api/lan-access'],
    ['fetchDocker', fetchDocker, '/api/docker'],
    ['fetchSpecs', fetchSpecs, '/api/specs'],
    ['fetchHue', fetchHue, '/api/hue'],
    ['fetchNetwork', fetchNetwork, '/api/network'],
    ['fetchSystem', fetchSystem, '/api/system'],
    ['fetchCameraEnergy', fetchCameraEnergy, '/api/camera-energy'],
    ['fetchLampEnergy', fetchLampEnergy, '/api/lamp-energy'],
    ['fetchMachineEnergy', fetchMachineEnergy, '/api/machine-energy'],
    ['fetchHeatingEnergy', fetchHeatingEnergy, '/api/heating-energy'],
    ['fetchAcEnergy', fetchAcEnergy, '/api/ac-energy'],
    ['fetchRackEnergy', fetchRackEnergy, '/api/rack-energy'],
    ['fetchFridgeEnergy', fetchFridgeEnergy, '/api/fridge-energy'],
    ['fetchDeskEnergy', fetchDeskEnergy, '/api/desk-energy'],
    ['fetchWasherEnergy', fetchWasherEnergy, '/api/washer-energy'],
    ['fetchTvEnergy', fetchTvEnergy, '/api/tv-energy'],
  ])('%s lit %s', async (_name, read, path) => {
    answer({ ok: true })
    expect(await read()).toEqual({ ok: true })
    expect(lastCall()[0]).toBe(path)
  })

  it('fetchTemperatures lit les points des jours demandés', async () => {
    answer({ points: [{ at: 1 }] })
    expect(await fetchTemperatures(7)).toEqual([{ at: 1 }])
    expect(lastCall()[0]).toBe('/api/temperatures?days=7')
  })

  it('fetchEnergySeries lit les points et les chauffes de la fenêtre ; sans chauffes dans la réponse : aucune', async () => {
    answer({ points: [{ at: 1 }], runs: [{ at: 2 }] })
    expect(await fetchEnergySeries(10, 20)).toEqual({ points: [{ at: 1 }], runs: [{ at: 2 }] })
    expect(lastCall()[0]).toBe('/api/energy-series?from=10&to=20')
    answer({ points: [] })
    expect(await fetchEnergySeries(10, 20)).toEqual({ points: [], runs: [] })
  })

  it('fetchEnergyLive lit les mesures de la dernière heure', async () => {
    answer({ points: [{ at: 1 }] })
    expect(await fetchEnergyLive()).toEqual([{ at: 1 }])
    expect(lastCall()[0]).toBe('/api/energy-live')
  })

  it('fetchOverview : complète ou seulement la base', async () => {
    answer({})
    await fetchOverview()
    expect(lastCall()[0]).toBe('/api/overview')
    answer({})
    await fetchOverview(false)
    expect(lastCall()[0]).toBe('/api/overview?part=database')
  })

  it('fetchTable : nom encodé, page, taille et filtre', async () => {
    answer({ items: [] })
    await fetchTable('hue events', 2, 20)
    expect(lastCall()[0]).toBe('/api/table?name=hue%20events&page=2&size=20')
    answer({ items: [] })
    await fetchTable('events', 0, 20, { match: 'cam', day: '' })
    expect(lastCall()[0]).toBe('/api/table?name=events&page=0&size=20&match=cam')
  })

  it('fetchClips : sauvegardés ou non, filtre par caméra, caméras rendues en options', async () => {
    answer({ items: [{ id: 'a' }], total: 1, page: 0, size: 20, cameras: ['cam'] })
    const result = await fetchClips(0, 20, true)
    expect(lastCall()[0]).toBe('/api/clips?page=0&size=20&saved=1')
    expect(result).toEqual({ items: [{ id: 'a' }], total: 1, page: 0, size: 20, options: ['cam'] })
    answer({ items: [], total: 0, page: 1, size: 20, cameras: [] })
    await fetchClips(1, 20, false, { match: 'cam', day: '' })
    expect(lastCall()[0]).toBe('/api/clips?page=1&size=20&saved=0&camera=cam')
  })
})

describe('écritures', () => {
  it('saveSetting envoie la caméra et le changement', async () => {
    answer({ camera: 'cam', live_fps: 5 })
    expect(await saveSetting('cam', { live_fps: 5 })).toEqual({ camera: 'cam', live_fps: 5 })
    expect(lastCall()).toEqual(['/api/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"camera":"cam","live_fps":5}' }])
  })

  it('fetchIntrusionAlert lit /api/intrusion-alert', async () => {
    answer({ since: 5 })
    expect(await fetchIntrusionAlert()).toEqual({ since: 5 })
    expect(lastCall()[0]).toBe('/api/intrusion-alert')
  })

  it('resetIntrusionAlert envoie un POST de remise à zéro', async () => {
    answer({ since: null })
    expect(await resetIntrusionAlert()).toEqual({ since: null })
    expect(lastCall()).toEqual(['/api/intrusion-alert/reset', { method: 'POST' }])
  })

  it('fetchSunsetLights lit /api/sunset-lights', async () => {
    answer({ enabled: true, lights: ['3'], offset_minutes: 0, next_run: null, catch_up_minutes: 60 })
    expect((await fetchSunsetLights()).enabled).toBe(true)
    expect(lastCall()[0]).toBe('/api/sunset-lights')
  })

  it('saveSunsetLights envoie l’interrupteur', async () => {
    answer({ enabled: false, lights: [], offset_minutes: 0, next_run: null, catch_up_minutes: 60 })
    expect((await saveSunsetLights(false)).enabled).toBe(false)
    expect(lastCall()).toEqual(['/api/sunset-lights', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: '{"enabled":false}' }])
  })

  it('saveServos envoie le changement', async () => {
    answer({ url: 'http://x' })
    expect(await saveServos({ url: 'http://x' })).toEqual({ url: 'http://x' })
    expect(lastCall()[0]).toBe('/api/servos')
    expect(lastCall()[1]).toMatchObject({ method: 'PUT', body: '{"url":"http://x"}' })
  })

  it('testServo joue un ordre, ou met le servo à l’origine', async () => {
    answer({ ok: true })
    await testServo('2', 'up')
    expect(lastCall()[0]).toBe('/api/servos/test')
    expect(lastCall()[1]).toMatchObject({ method: 'POST', body: '{"shutter":"2","command":"up","origin":false}' })
    answer({ ok: true })
    await testServo('5', 'stop', true)
    expect(lastCall()[1]?.body).toBe('{"shutter":"5","command":"stop","origin":true}')
  })

  it('saveLanAccess envoie le changement', async () => {
    const saved = { enabled: true, cameras: false, shutters: false, lights: false, ac: false, address: 'https://x' }
    answer(saved)
    expect(await saveLanAccess({ enabled: true })).toEqual(saved)
    expect(lastCall()[0]).toBe('/api/lan-access')
    expect(lastCall()[1]?.method).toBe('PUT')
    expect(lastCall()[1]?.body).toBe('{"enabled":true}')
  })
})

describe('fileUrl', () => {
  it('sert les fichiers du disque backup', () => {
    expect(fileUrl('clips/cam/a.mp4')).toBe('/files/clips/cam/a.mp4')
  })
})
