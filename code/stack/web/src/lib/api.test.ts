import { reply, stubFetch } from '@/test/fetch'
import {
  ApiError,
  askAi,
  cancelAi,
  markAiSeen,
  fetchAi,
  rateRecapPoint,
  cancelFade,
  checkKey,
  clearStoredKey,
  fetchAutomations,
  fetchAbsence,
  setAbsence,
  fetchCarAbsence,
  setCarAbsence,
  fetchAntiTheft,
  setAntiTheft,
  fetchIntrusion,
  fetchIntrusionAlert,
  setIntrusion,
  fetchMotionIntrusion,
  setMotionIntrusion,
  fetchWifiGuard,
  setWifiGuard,
  fetchNightClub,
  setNightClub,
  fetchZigbee,
  pairOpening,
  fetchVacation,
  setVacation,
  setFridge,
  lightsOffAll,
  fetchAcOutdoorRule,
  fetchAlarms,
  ringAlarm,
  saveAlarms,
  stopAlarm,
  fetchAcSchedule,
  setAcOutdoorRule,
  fetchClaudeAutomations,
  setAcSchedule,
  setClaudeAutomations,
  setHueAutomation,
  fetchEvents,
  fetchGuestLan,
  fetchFade,
  fetchLampPositions,
  fetchLights,
  fetchLive,
  fetchPlug,
  fetchFridge,
  fetchShutters,
  closeShutterHalf,
  sendShutter,
  setShutterAuto,
  fetchPower,
  fetchCameraZoom,
  setCameraZoom,
  fetchRecording,
  fetchSavedEvents,
  fetchSensors,
  fetchSpotlights,
  setSpotlight,
  fetchCast,
  startCast,
  stopCast,
  fetchClipShapes,
  fetchSnapshot,
  fetchSnapshotTimes,
  fetchCables,
  fetchMarkers,
  fetchZones,
  isKeyRefused,
  KEY_STORAGE,
  putMarkers,
  putZone,
  setCameraPower,
  setAc,
  fetchAc,
  setClipName,
  setClipRead,
  setClipSaved,
  setHue,
  setPlug,
  saveHeating,
  fetchHeating,
  startFade,
  startRecording,
  stopRecording,
} from './api'

describe('ApiError et isKeyRefused', () => {
  it('garde le statut et reconnaît un refus 401', () => {
    const error = new ApiError(401, 'non')
    expect(error.status).toBe(401)
    expect(error.message).toBe('non')
    expect(isKeyRefused(error)).toBe(true)
    expect(isKeyRefused(new ApiError(500, 'x'))).toBe(false)
    expect(isKeyRefused(new Error('x'))).toBe(false)
  })
})

describe('lectures (GET)', () => {
  const reads: [string, (k: string) => Promise<unknown>, string][] = [
    ['checkKey', (k) => checkKey(k), '/auth'],
    ['fetchLive', (k) => fetchLive(k), '/direct'],
    ['fetchEvents', (k) => fetchEvents(k), '/events'],
    ['fetchSavedEvents', (k) => fetchSavedEvents(k), '/events?saved=1'],
    ['fetchPower', (k) => fetchPower(k), '/poe'],
    ['fetchCameraZoom', (k) => fetchCameraZoom(k, 'c 1'), '/cameras/c%201/zoom'],
    ['fetchPlug', (k) => fetchPlug(k), '/plug'],
    ['fetchFridge', (k) => fetchFridge(k), '/fridge'],
    ['fetchAbsence', (k) => fetchAbsence(k), '/absence'],
    ['fetchCarAbsence', (k) => fetchCarAbsence(k), '/absence/car'],
    ['fetchAntiTheft', (k) => fetchAntiTheft(k), '/anti-theft'],
    ['fetchIntrusion', (k) => fetchIntrusion(k), '/intrusion'],
    ['fetchIntrusionAlert', (k) => fetchIntrusionAlert(k), '/intrusion/alert'],
    ['fetchMotionIntrusion', (k) => fetchMotionIntrusion(k), '/intrusion/detection'],
    ['fetchWifiGuard', (k) => fetchWifiGuard(k), '/box/guest-only'],
    ['fetchNightClub', (k) => fetchNightClub(k), '/nightclub'],
    ['fetchZigbee', (k) => fetchZigbee(k), '/zigbee'],
    ['fetchVacation', (k) => fetchVacation(k), '/vacation'],
    ['fetchHeating', (k) => fetchHeating(k), '/plug/heating'],
    ['fetchShutters', (k) => fetchShutters(k), '/shutters'],
    ['fetchLights', (k) => fetchLights(k), '/hue'],
    ['fetchAutomations', (k) => fetchAutomations(k), '/hue/automations'],
    ['fetchAcSchedule', (k) => fetchAcSchedule(k), '/ac/schedule'],
    ['fetchAcOutdoorRule', (k) => fetchAcOutdoorRule(k), '/ac/outdoor-rule'],
    ['fetchAlarms', (k) => fetchAlarms(k), '/alarms'],
    ['fetchClaudeAutomations', (k) => fetchClaudeAutomations(k), '/ai/automations'],
    ['fetchSensors', (k) => fetchSensors(k), '/hue/sensors'],
    ['fetchLampPositions', (k) => fetchLampPositions(k), '/hue/positions'],
    ['fetchSnapshotTimes', (k) => fetchSnapshotTimes(k, 'a b', 1.7, 2.1), '/snapshots?camera=a%20b&from=1&to=3'],
    ['fetchZones', (k) => fetchZones(k), '/zones'],
    ['fetchMarkers', (k) => fetchMarkers(k), '/markers'],
    ['fetchFade', (k) => fetchFade(k, 'l 1'), '/hue/lights/l%201/fade'],
    ['fetchRecording', (k) => fetchRecording(k, 'c 1'), '/record/c%201'],
    ['fetchSpotlights', (k) => fetchSpotlights(k), '/spotlights'],
    ['fetchCast', (k) => fetchCast(k), '/cast'],
  ]
  it.each(reads)('%s appelle %s avec la clé et rend le JSON', async (name, call, path) => {
    const spy = stubFetch(() => reply([1]))
    if (name === 'checkKey') {
      expect(await (call('k') as Promise<Response>).then((r) => r.status)).toBe(200)
    } else {
      expect(await call('k')).toEqual([1])
    }
    expect(spy).toHaveBeenCalledWith(path, { headers: { 'X-House-Key': 'k' } })
  })
  it.each(reads)('%s : 401 devient « clé refusée », autre statut une ApiError', async (_name, call) => {
    stubFetch(() => reply({}, 401))
    await expect(call('k')).rejects.toMatchObject({ status: 401, message: 'clé refusée' })
    stubFetch(() => reply({}, 500))
    await expect(call('k')).rejects.toMatchObject({ status: 500 })
  })

  it('pairOpening : POST avec l’emplacement pour associer, DELETE sans corps pour annuler ; un refus est une ApiError', async () => {
    const spy = stubFetch(() => reply({ pairing: 'porte' }))
    expect(await pairOpening('k', 'porte')).toEqual({ pairing: 'porte' })
    const headers = { 'X-House-Key': 'k', 'Content-Type': 'application/json' }
    expect(spy).toHaveBeenLastCalledWith('/zigbee/pair', { method: 'POST', headers, body: JSON.stringify({ id: 'porte' }) })
    await pairOpening('k', null)
    expect(spy).toHaveBeenLastCalledWith('/zigbee/pair', { method: 'DELETE', headers, body: undefined })
    stubFetch(() => reply({}, 503))
    await expect(pairOpening('k', 'porte')).rejects.toMatchObject({ status: 503, message: '/zigbee/pair : HTTP 503' })
  })

  it('fetchCables rend la liste des câbles', async () => {
    const spy = stubFetch(() => reply({ cables: [{ id: 'c1', points: [] }] }))
    expect(await fetchCables('k')).toEqual([{ id: 'c1', points: [] }])
    expect(spy).toHaveBeenCalledWith('/cables', { headers: { 'X-House-Key': 'k' } })
  })

  it('fetchEvents avec fenêtre complète', async () => {
    const spy = stubFetch(() => reply([]))
    await fetchEvents('k', { camera: 'c', from: 1.9, to: 2.1, limit: 5 })
    expect(spy.mock.calls[0][0]).toBe('/events?camera=c&from=1&to=3&limit=5')
  })
  it('fetchEvents avec seulement la caméra', async () => {
    const spy = stubFetch(() => reply([]))
    await fetchEvents('k', { camera: 'c' })
    expect(spy.mock.calls[0][0]).toBe('/events?camera=c')
  })

  it('fetchClipShapes lit les contours du clip', async () => {
    const spy = stubFetch(() => reply({ frames: [[1, [[[0.1, 0.1], [0.2, 0.1], [0.2, 0.2]]]]] }))
    const result = await fetchClipShapes('k', '/clips/e1/shapes')
    expect(result.frames).toHaveLength(1)
    expect(spy.mock.calls[0][0]).toBe('/clips/e1/shapes')
  })

  it('fetchSnapshot lit l’instant exact et le code de l’image', async () => {
    const spy = stubFetch(() => reply('img', 200, { 'X-Snapshot-At': '1234', 'X-Snapshot-Code': 'dab' }))
    const result = await fetchSnapshot('k', 'a b', 10.9)
    expect(result.takenAt).toBe(1234)
    expect(result.code).toBe('dab')
    expect(await result.blob.text()).toBe('img')
    expect(spy.mock.calls[0][0]).toBe('/snapshot?camera=a%20b&at=10')
  })
  it.each([[''], ['0'], ['abc']])('fetchSnapshot : en-tête « %s » donne null', async (header) => {
    stubFetch(() => reply('img', 200, header ? { 'X-Snapshot-At': header } : {}))
    const result = await fetchSnapshot('k', 'c', 1)
    expect(result.takenAt).toBeNull()
    expect(result.code).toBe('')
  })
})

describe('écritures', () => {
  const writes: [string, (k: string) => Promise<unknown>, string, string, unknown][] = [
    ['setClipSaved', (k) => setClipSaved(k, 'a/b', true), '/clips/a%2Fb/saved', 'PUT', { saved: true }],
    ['setClipName', (k) => setClipName(k, 'a/b', 'corneille'), '/clips/a%2Fb/name', 'PUT', { name: 'corneille' }],
    ['setClipRead', (k) => setClipRead(k, 'a/b', true), '/clips/a%2Fb/read', 'PUT', { read: true }],
    ['setAc', (k) => setAc(k, 'a 1', { on: true }), '/ac/a%201', 'POST', { on: true }],
    ['setCameraPower', (k) => setCameraPower(k, 'c 1', false), '/poe/c%201', 'POST', { on: false }],
    ['setCameraZoom', (k) => setCameraZoom(k, 'c 1', 12), '/cameras/c%201/zoom', 'PUT', { pos: 12 }],
    ['saveHeating', (k) => saveHeating(k, { thresholdC: 2 }), '/plug/heating', 'PUT', { thresholdC: 2 }],
    ['sendShutter', (k) => sendShutter(k, 'a 1', 'stop'), '/shutters/a%201', 'POST', { command: 'stop' }],
    ['setShutterAuto', (k) => setShutterAuto(k, 'a 1', { open: true }), '/shutters/a%201/auto', 'PUT', { open: true }],
    ['setPlug seul', (k) => setPlug(k, true), '/plug', 'POST', { on: true }],
    ['setPlug minuteur et mouvement', (k) => setPlug(k, true, 5, true), '/plug', 'POST', { on: true, minutes: 5, offOnMotion: true }],
    ['setHue', (k) => setHue(k, 'lights', 'l 1', { on: true, bri: 3 }), '/hue/lights/l%201', 'PUT', { on: true, bri: 3 }],
    ['putZone', (k) => putZone(k, 'c 1', [[0, 0]]), '/zones/c%201', 'PUT', { points: [[0, 0]] }],
    ['putZone null', (k) => putZone(k, 'c', null), '/zones/c', 'PUT', { points: null }],
    ['putMarkers', (k) => putMarkers(k, 'c 1', [{ target: 'd', x: 0.2, y: 0.3 }]), '/markers/c%201', 'PUT', { markers: [{ target: 'd', x: 0.2, y: 0.3 }] }],
    ['putMarkers null', (k) => putMarkers(k, 'c', null), '/markers/c', 'PUT', { markers: null }],
    ['startFade', (k) => startFade(k, 'l 1'), '/hue/lights/l%201/fade', 'POST', { minutes: 15 }],
    ['setHueAutomation', (k) => setHueAutomation(k, 'r 1', false), '/hue/automations/r%201', 'PUT', { enabled: false }],
    ['setAcSchedule', (k) => setAcSchedule(k, true), '/ac/schedule', 'PUT', { enabled: true }],
    ['setAcOutdoorRule', (k) => setAcOutdoorRule(k, false), '/ac/outdoor-rule', 'PUT', { enabled: false }],
    ['saveAlarms', (k) => saveAlarms(k, { '08:00': 2, '08:30': null }), '/alarms', 'PUT', { slots: { '08:00': 2, '08:30': null } }],
    ['setClaudeAutomations', (k) => setClaudeAutomations(k, { alerts: false }), '/ai/automations', 'PUT', { alerts: false }],
    ['setAbsence', (k) => setAbsence(k, true), '/absence', 'PUT', { away: true }],
    ['setCarAbsence', (k) => setCarAbsence(k, true), '/absence/car', 'PUT', { enabled: true }],
    ['setAntiTheft', (k) => setAntiTheft(k, false), '/anti-theft', 'PUT', { enabled: false }],
    ['setIntrusion', (k) => setIntrusion(k, true), '/intrusion', 'PUT', { active: true }],
    ['setMotionIntrusion', (k) => setMotionIntrusion(k, true), '/intrusion/detection', 'PUT', { enabled: true }],
    ['setMotionIntrusion (muet)', (k) => setMotionIntrusion(k, true, false), '/intrusion/detection', 'PUT', { enabled: true, siren: false }],
    ['setWifiGuard', (k) => setWifiGuard(k, true), '/box/guest-only', 'PUT', { enabled: true }],
    ['setNightClub', (k) => setNightClub(k, true), '/nightclub', 'PUT', { enabled: true }],
    ['setVacation', (k) => setVacation(k, true), '/vacation', 'PUT', { enabled: true }],
    ['setFridge', (k) => setFridge(k, false), '/fridge', 'PUT', { on: false }],
    ['setSpotlight', (k) => setSpotlight(k, 'c 1', true), '/spotlights/c%201', 'PUT', { on: true }],
  ]
  it.each([
    ['startCast', () => startCast('k', 'c 1'), '/cast/c%201', 'POST'],
    ['stopCast', () => stopCast('k'), '/cast', 'DELETE'],
    ['ringAlarm', () => ringAlarm('k', 3), '/alarms/ring', 'POST'],
    ['stopAlarm', () => stopAlarm('k'), '/alarms/ring', 'DELETE'],
  ])('%s : la requête, sa réponse, 401 et erreurs HTTP', async (_n, call, path, method) => {
    const spy = stubFetch(() => reply({ camera: 'c' }))
    await expect(call()).resolves.toEqual({ camera: 'c' })
    expect(spy.mock.calls[0][0]).toBe(path)
    expect(spy.mock.calls[0][1]?.method).toBe(method)
    expect((spy.mock.calls[0][1]?.headers as Record<string, string>)['X-House-Key']).toBe('k')
    stubFetch(() => reply({}, 401))
    await expect(call()).rejects.toMatchObject({ status: 401 })
    stubFetch(() => reply({}, 502))
    await expect(call()).rejects.toMatchObject({ status: 502 })
  })
  it.each(writes)('%s envoie la bonne requête', async (_n, call, path, method, body) => {
    const spy = stubFetch(() => reply({ ok: 1 }))
    await call('k')
    const [calledPath, init] = spy.mock.calls[0]
    expect(calledPath).toBe(path)
    expect(init?.method).toBe(method)
    expect(JSON.parse(String(init?.body))).toEqual(body)
    expect((init?.headers as Record<string, string>)['X-House-Key']).toBe('k')
  })
  it.each([...writes, ['cancelFade', (k: string) => cancelFade(k, 'l 1'), '', '', null] as (typeof writes)[number]])(
    '%s : 401 et erreurs HTTP',
    async (_n, call) => {
      stubFetch(() => reply({}, 401))
      await expect(call('k')).rejects.toMatchObject({ status: 401 })
      stubFetch(() => reply({}, 502))
      await expect(call('k')).rejects.toMatchObject({ status: 502 })
    },
  )
  it('closeShutterHalf : POST sans corps, rend le volet ; 401 et erreurs HTTP', async () => {
    const spy = stubFetch(() => reply({ id: 'a 1', halfRunning: true }))
    expect(await closeShutterHalf('k', 'a 1')).toEqual({ id: 'a 1', halfRunning: true })
    expect(spy).toHaveBeenCalledWith('/shutters/a%201/half', { method: 'POST', headers: { 'X-House-Key': 'k' } })
    stubFetch(() => reply({}, 401))
    await expect(closeShutterHalf('k', 'a')).rejects.toMatchObject({ status: 401 })
    stubFetch(() => reply({}, 409))
    await expect(closeShutterHalf('k', 'a')).rejects.toMatchObject({ status: 409 })
  })
  it('saveHeating : le texte du refus de l’API, ou un message par défaut', async () => {
    stubFetch(() => reply({ error: 'minutes must be an integer from 1 to 120' }, 400))
    await expect(saveHeating('k', { minutes: 0 })).rejects.toMatchObject({ status: 400, message: 'minutes must be an integer from 1 to 120' })
    stubFetch(() => reply('oups', 400))
    await expect(saveHeating('k', {})).rejects.toMatchObject({ status: 400, message: '/plug/heating : HTTP 400' })
    stubFetch(() => reply({ error: 3 }, 400))
    await expect(saveHeating('k', {})).rejects.toMatchObject({ message: '/plug/heating : HTTP 400' })
  })
  it('lightsOffAll : POST sans corps, rend le compte ; une erreur HTTP est levée', async () => {
    const spy = stubFetch(() => reply({ off: 2, failed: 1 }))
    await expect(lightsOffAll('k')).resolves.toEqual({ off: 2, failed: 1 })
    expect(spy.mock.calls[0][0]).toBe('/hue/lights/off')
    expect(spy.mock.calls[0][1]?.method).toBe('POST')
    stubFetch(() => reply({}, 502))
    await expect(lightsOffAll('k')).rejects.toMatchObject({ status: 502 })
  })
  it('fetchGuestLan rend l’adresse de la page invité', async () => {
    const spy = stubFetch(() => reply({ configured: true, url: 'u' }))
    expect(await fetchGuestLan('k')).toEqual({ configured: true, url: 'u' })
    expect(spy.mock.calls[0][0]).toBe('/guest-lan/link')
  })
  it('fetchAc rend la liste des unités', async () => {
    const spy = stubFetch(() => reply({ units: [{ id: 'a' }] }))
    expect(await fetchAc('k')).toEqual([{ id: 'a' }])
    expect(spy.mock.calls[0][0]).toBe('/ac')
  })
  it('setClipName rend le nom gardé par l’API', async () => {
    stubFetch(() => reply({ id: 'a', name: 'corneille' }))
    expect(await setClipName('k', 'a', 'corneille')).toBe('corneille')
  })
  it('cancelFade envoie DELETE sans corps', async () => {
    const spy = stubFetch(() => reply({ fading: false, ends_at: null }))
    await cancelFade('k', 'l1')
    expect(spy.mock.calls[0][1]?.method).toBe('DELETE')
    expect(spy.mock.calls[0][1]?.body).toBeUndefined()
  })
  it('startRecording / stopRecording', async () => {
    const spy = stubFetch(() => reply({}))
    await startRecording('k', 'c 1')
    await stopRecording('k', 'c 1')
    expect(spy.mock.calls.map(([p, i]) => [p, i?.method])).toEqual([
      ['/record/c%201', 'POST'],
      ['/record/c%201', 'DELETE'],
    ])
    stubFetch(() => reply({}, 401))
    await expect(startRecording('k', 'c')).rejects.toMatchObject({ status: 401 })
    stubFetch(() => reply({}, 500))
    await expect(stopRecording('k', 'c')).rejects.toMatchObject({ status: 500 })
  })
  it('onglet IA : lire, poser une question, nouvelle conversation, annuler', async () => {
    const state = { messages: [], recaps: [], progress: null }
    const spy = stubFetch(() => reply(state))
    expect(await fetchAi('k')).toEqual(state)
    expect(await askAi('k', 'Combien ?')).toEqual(state)
    await cancelAi('k')
    expect(spy.mock.calls.map(([p, i]) => [p, i?.method ?? 'GET', i?.body])).toEqual([
      ['/ai', 'GET', undefined],
      ['/ai', 'POST', JSON.stringify({ text: 'Combien ?' })],
      ['/ai/cancel', 'POST', undefined],
    ])
    stubFetch(() => reply({ seenAt: 7 }))
    expect(await markAiSeen('k')).toBe(7)
    stubFetch(() => reply({}, 401))
    await expect(askAi('k', 'q')).rejects.toMatchObject({ status: 401 })
    stubFetch(() => reply({}, 409))
    await expect(cancelAi('k')).rejects.toMatchObject({ status: 409 })
  })
  it('rateRecapPoint envoie la note (null la retire)', async () => {
    const spy = stubFetch(() => reply({}))
    await rateRecapPoint('k', 'r 1', 'p/1', 'interesting')
    await rateRecapPoint('k', 'r1', 'p1', null)
    expect(spy.mock.calls.map(([p, i]) => [p, i?.method, i?.body])).toEqual([
      ['/recaps/r%201/points/p%2F1', 'PUT', JSON.stringify({ rating: 'interesting' })],
      ['/recaps/r1/points/p1', 'PUT', JSON.stringify({ rating: null })],
    ])
    stubFetch(() => reply({}, 401))
    await expect(rateRecapPoint('k', 'r', 'p', null)).rejects.toMatchObject({ status: 401 })
    stubFetch(() => reply({}, 404))
    await expect(rateRecapPoint('k', 'r', 'p', null)).rejects.toMatchObject({ status: 404 })
  })
})

describe('clearStoredKey', () => {
  it('efface l’ancienne clé de l’onglet', () => {
    sessionStorage.setItem(KEY_STORAGE, 'x')
    clearStoredKey()
    expect(sessionStorage.getItem(KEY_STORAGE)).toBeNull()
  })
  it('ignore un stockage indisponible', () => {
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('privé')
    })
    expect(() => clearStoredKey()).not.toThrow()
  })
})
