import type { AcSchedule, ClaudeAutomations, EventRow, HeatingStatus, HueAutomation, HueRoom, PlugState, ShutterInfo, Spotlight } from '@/types'
import { createDemoFetch } from './demoFetch'

const call = async (demo: typeof fetch, path: string, method = 'GET', body?: unknown): Promise<{ status: number; json: unknown }> => {
  const res = await demo(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  return { status: res.status, json: await res.json() }
}

describe('routes : la prise', () => {
  it('allumée avec minuteur et détecteur, le temps passe, le minuteur la coupe', async () => {
    let clock = 1_000_000
    const demo = createDemoFetch(() => clock)
    expect(((await call(demo, '/plug')).json as PlugState).on).toBe(false)
    expect((await call(demo, '/fridge')).json).toEqual({ watts: 62, on: true, rssi: -55 })
    expect((await call(demo, '/desk')).json).toEqual({ watts: 140, on: true, rssi: -50 })
    expect((await call(demo, '/plug', 'POST', { on: true, minutes: 10, offOnMotion: true })).json).toMatchObject({ on: true, timerSeconds: 600, offOnMotion: true })
    clock += 90
    expect((await call(demo, '/plug')).json).toMatchObject({ on: true, onTime: 90, timerSeconds: 510 })
    // Un nouvel ordre « allumée » garde l'heure d'allumage ; sans minuteur, plus de compte à rebours.
    expect((await call(demo, '/plug', 'POST', { on: true })).json).toMatchObject({ on: true, onTime: 90, timerSeconds: null, offOnMotion: false })
    expect((await call(demo, '/plug', 'POST', { on: true, minutes: 1 })).json).toMatchObject({ timerSeconds: 60 })
    clock += 61
    expect((await call(demo, '/plug')).json).toMatchObject({ on: false, onTime: 0, timerSeconds: null })
    expect((await call(demo, '/plug', 'POST', { on: true })).json).toMatchObject({ on: true, onTime: 0 })
    expect((await call(demo, '/plug', 'POST', { on: false, minutes: 5 })).json).toMatchObject({ on: false, onTime: 0, timerSeconds: null })
  })
})

describe('routes : les projecteurs des caméras', () => {
  it('lus, allumés en mémoire ; refusés si mal formés, inconnus pour une autre caméra', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/spotlights')).json).toEqual([{ camera: 'pommier', on: false }, { camera: 'potager', on: false }])
    expect((await call(demo, '/spotlights/pommier', 'PUT', { on: true })).json).toEqual({ camera: 'pommier', on: true })
    expect(((await call(demo, '/spotlights')).json as Spotlight[])[0].on).toBe(true)
    expect((await call(demo, '/spotlights/potager', 'PUT', { on: 'oui' })).status).toBe(400)
    expect((await call(demo, '/spotlights/portail', 'PUT', { on: true })).status).toBe(404)
  })
})

describe('routes : les automatisations', () => {
  it('les règles des lumières : lues avec leurs phrases, activées ou coupées en mémoire, refusées si mal formées', async () => {
    const demo = createDemoFetch()
    const rules = (await call(demo, '/hue/automations')).json as HueAutomation[]
    expect(rules).toHaveLength(3)
    expect(rules[0]).toMatchObject({ name: 'Lumière du couloir', enabled: true, lines: ['Allume à la tombée de la nuit', 'Éteint à 23 h'] })
    expect((await call(demo, '/hue/automations/1', 'PUT', { enabled: false })).json).toMatchObject({ id: '1', enabled: false })
    expect(((await call(demo, '/hue/automations')).json as HueAutomation[])[0].enabled).toBe(false)
    expect((await call(demo, '/hue/automations/1', 'PUT', { enabled: 'oui' })).status).toBe(400)
    expect((await call(demo, '/hue/automations/99', 'PUT', { enabled: true })).status).toBe(404)
    // Chaque démo repart de zéro : rien n'est gardé d'une page à l'autre.
    expect(((await call(createDemoFetch(), '/hue/automations')).json as HueAutomation[])[0].enabled).toBe(true)
  })
  it('absence, voiture, anti-voleur, vacances, frigo : lus, changés en mémoire, refusés si mal formés ; éteindre toutes les lumières répond', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/hue/lights/off', 'POST')).json).toEqual({ off: 0, failed: 0 })
    expect((await call(demo, '/absence')).json).toMatchObject({ away: false, since: null })
    expect((await call(demo, '/absence', 'PUT', { away: true })).json).toMatchObject({ away: true, failed: 0 })
    expect((await call(demo, '/absence')).json).toMatchObject({ away: true })
    expect((await call(demo, '/absence', 'PUT', { away: false })).json).toMatchObject({ away: false, since: null })
    expect((await call(demo, '/absence', 'PUT', { away: 'oui' })).status).toBe(400)
    expect((await call(demo, '/absence/car', 'PUT', { enabled: true })).json).toMatchObject({ enabled: true })
    expect((await call(demo, '/absence/car')).json).toMatchObject({ enabled: true })
    expect((await call(demo, '/absence/car', 'PUT', { enabled: 1 })).status).toBe(400)
    expect((await call(demo, '/anti-theft', 'PUT', { enabled: true })).json).toEqual({ enabled: true })
    expect((await call(demo, '/anti-theft')).json).toEqual({ enabled: true })
    expect((await call(demo, '/anti-theft', 'PUT', {})).status).toBe(400)
    expect((await call(demo, '/intrusion')).json).toEqual({ active: false, since: null })
    expect((await call(demo, '/intrusion', 'PUT', { active: true })).json).toMatchObject({ active: true })
    expect((await call(demo, '/intrusion', 'PUT', { active: false })).json).toEqual({ active: false, since: null })
    expect((await call(demo, '/intrusion', 'PUT', {})).status).toBe(400)
    expect((await call(demo, '/intrusion/alert')).json).toEqual({ since: null })
    expect((await call(demo, '/intrusion/detection')).json).toEqual({ enabled: false, siren: true })
    expect((await call(demo, '/intrusion/detection', 'PUT', { enabled: true })).json).toEqual({ enabled: true, siren: true })
    expect((await call(demo, '/intrusion/detection', 'PUT', { enabled: true, siren: false })).json).toEqual({ enabled: true, siren: false })
    expect((await call(demo, '/intrusion/detection', 'PUT', {})).status).toBe(400)
    expect((await call(demo, '/vacation', 'PUT', { enabled: true })).json).toMatchObject({ enabled: true, failed: 0 })
    expect((await call(demo, '/vacation')).json).toMatchObject({ enabled: true })
    expect((await call(demo, '/vacation', 'PUT', { enabled: false })).json).toMatchObject({ enabled: false, since: null })
    expect((await call(demo, '/vacation', 'PUT', {})).status).toBe(400)
    expect((await call(demo, '/fridge', 'PUT', { on: false })).json).toEqual({ watts: 0, on: false, rssi: -55 })
    expect((await call(demo, '/fridge')).json).toEqual({ watts: 0, on: false, rssi: -55 })
    expect((await call(demo, '/fridge', 'PUT', { on: true })).json).toEqual({ watts: 62, on: true, rssi: -55 })
    expect((await call(demo, '/fridge', 'PUT', { on: 'non' })).status).toBe(400)
  })
  it('la clim programmée : les unités sont celles des clims, ON / OFF en mémoire', async () => {
    const demo = createDemoFetch()
    const schedule = (await call(demo, '/ac/schedule')).json as AcSchedule
    expect(schedule).toEqual({ enabled: true, units: ['chambre-invite', 'chambre-matou'], on: '08:00', off: '10:00' })
    const units = ((await call(demo, '/ac')).json as { units: { id: string }[] }).units.map((unit) => unit.id)
    for (const unit of schedule.units) expect(units).toContain(unit)
    expect((await call(demo, '/ac/schedule', 'PUT', { enabled: false })).json).toMatchObject({ enabled: false, on: '08:00' })
    expect(((await call(demo, '/ac/schedule')).json as AcSchedule).enabled).toBe(false)
    expect((await call(demo, '/ac/schedule', 'PUT', { enabled: 1 })).status).toBe(400)
  })
  it('la clim du salon selon le dehors : lue, ON / OFF en mémoire', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/ac/outdoor-rule')).json).toEqual({ enabled: true, step: 'cold', outsideTemp: 3 })
    expect((await call(demo, '/ac/outdoor-rule', 'PUT', { enabled: false })).json).toMatchObject({ enabled: false, step: null })
    expect((await call(demo, '/ac/outdoor-rule', 'PUT', { enabled: true })).json).toMatchObject({ enabled: true, step: 'cold' })
    expect((await call(demo, '/ac/outdoor-rule', 'PUT', { enabled: 1 })).status).toBe(400)
  })
  it('les automatismes de Claude : lus, changés un par un, refusés si ce n’est pas un booléen', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/ai/automations')).json).toEqual({ recaps: true, alerts: true, emptyClips: false, scan: true })
    expect((await call(demo, '/ai/automations', 'PUT', { alerts: false })).json).toEqual({ recaps: true, alerts: false, emptyClips: false, scan: true })
    expect(((await call(demo, '/ai/automations')).json as ClaudeAutomations).alerts).toBe(false)
    expect((await call(demo, '/ai/automations', 'PUT', { recaps: 'non' })).status).toBe(400)
  })
  it('les volets lus avec leur automatisme, et les autres services de Claude restent inconnus (404)', async () => {
    const demo = createDemoFetch()
    const { shutters } = (await call(demo, '/shutters')).json as { shutters: ShutterInfo[] }
    expect(shutters.some((shutter) => shutter.auto !== null)).toBe(true)
    expect((await call(demo, '/ai/chat')).status).toBe(404)
  })
})

describe('routes : le chauffage', () => {
  it('lu avec la température de la cage, réglé, refusé si la valeur est mauvaise', async () => {
    const demo = createDemoFetch(() => new Date('2026-11-28T12:00:00').getTime() / 1000)
    const status = (await call(demo, '/plug/heating')).json as HeatingStatus
    expect(status).toMatchObject({ enabled: true, thresholdC: 8, temperature: 18.2, night: false, cold: false })
    const saved = await call(demo, '/plug/heating', 'PUT', { thresholdC: 20, enabled: false })
    expect(saved.json).toMatchObject({ enabled: false, thresholdC: 20, minutes: 30, cold: true })
    expect((await call(demo, '/plug/heating', 'PUT', { minutes: 'beaucoup' })).status).toBe(400)
    expect((await call(demo, '/plug/heating', 'PUT', { cooldownMinutes: -1 })).status).toBe(400)
    expect((await call(demo, '/plug/heating', 'PUT', { enabled: 'oui' })).status).toBe(400)
    // La protection : coupée au départ, gardée, refusée si ce n'est pas un booléen.
    expect(status.motionGuard).toBe(false)
    expect((await call(demo, '/plug/heating', 'PUT', { motionGuard: true })).json).toMatchObject({ motionGuard: true, enabled: false })
    expect((await call(demo, '/plug/heating', 'PUT', { motionGuard: 'oui' })).status).toBe(400)
  })
  it('la nuit va de 21 h à 7 h', async () => {
    const late = createDemoFetch(() => new Date('2026-11-28T23:00:00').getTime() / 1000)
    expect(((await call(late, '/plug/heating')).json as HeatingStatus).night).toBe(true)
    const early = createDemoFetch(() => new Date('2026-11-28T05:00:00').getTime() / 1000)
    expect(((await call(early, '/plug/heating')).json as HeatingStatus).night).toBe(true)
  })
})

describe('routes : les lampes', () => {
  it('l’extinction en douceur : la luminosité descend, puis la lampe s’éteint', async () => {
    let clock = 2_000_000
    const demo = createDemoFetch(() => clock)
    const lamp = async () => ((await call(demo, '/hue')).json as HueRoom[]).flatMap((room) => room.lights).find((light) => light.id === '18')
    expect((await call(demo, '/hue/lights/18/fade')).json).toEqual({ fading: false, ends_at: null })
    expect((await call(demo, '/hue/lights/18/fade', 'POST')).json).toMatchObject({ fading: true, duration_seconds: 900, from_bri: 200 })
    clock += 450
    expect((await lamp())?.bri).toBe(101)
    expect((await call(demo, '/hue/lights/18/fade')).json).toMatchObject({ fading: true })
    clock += 450
    expect(await lamp()).toMatchObject({ on: false, bri: 1 })
    expect((await call(demo, '/hue/lights/18/fade')).json).toEqual({ fading: false, ends_at: null })
  })
  it('annulée, ou arrêtée par un ordre manuel ; une lampe inconnue : 404', async () => {
    const demo = createDemoFetch()
    await call(demo, '/hue/lights/22/fade', 'POST')
    expect((await call(demo, '/hue/lights/22/fade', 'DELETE')).json).toEqual({ fading: false, ends_at: null })
    await call(demo, '/hue/lights/22/fade', 'POST')
    await call(demo, '/hue/lights/22', 'PUT', { bri: 254 })
    expect((await call(demo, '/hue/lights/22/fade')).json).toEqual({ fading: false, ends_at: null })
    expect((await call(demo, '/hue/lights/999/fade', 'POST')).status).toBe(404)
  })
  it('une extinction dont la lampe a disparu est ignorée', async () => {
    // Rien ne retire une lampe de la démo : on vérifie seulement que la lecture des pièces reste valide après plusieurs extinctions.
    const demo = createDemoFetch()
    await call(demo, '/hue/lights/18/fade', 'POST')
    await call(demo, '/hue/lights/3/fade', 'POST')
    expect((await call(demo, '/hue')).status).toBe(200)
  })
})

describe('routes : les volets', () => {
  it('l’action automatique se règle pour ceux qui en ont une', async () => {
    const demo = createDemoFetch()
    const { shutters } = (await call(demo, '/shutters')).json as { shutters: ShutterInfo[] }
    expect(shutters.find((shutter) => shutter.id === 'pc')?.auto).toBeNull()
    expect((await call(demo, '/shutters/salon/auto', 'PUT', { close: true, open: false })).status).toBe(200)
    expect((await call(demo, '/shutters/salon/auto', 'PUT', {})).status).toBe(200)
    const after = ((await call(demo, '/shutters')).json as { shutters: ShutterInfo[] }).shutters.find((shutter) => shutter.id === 'salon')
    expect(after?.auto).toEqual({ open: false, close: true })
    expect((await call(demo, '/shutters/pc/auto', 'PUT', { open: true })).status).toBe(404)
    expect((await call(demo, '/shutters/cave/auto', 'PUT', { open: true })).status).toBe(404)
  })
})

describe('routes : les événements', () => {
  it('les derniers, ceux d’une caméra dans une fenêtre, tous sans clip', async () => {
    const clock = 3_000_000
    const demo = createDemoFetch(() => clock)
    const all = (await call(demo, '/events')).json as EventRow[]
    expect(all).toHaveLength(16)
    expect(all.every((event) => event.clip === null && event.clip_h264 === null)).toBe(true)
    expect(all[0].started_at).toBeGreaterThan(all[1].started_at)
    const mine = (await call(demo, '/events?camera=portail')).json as EventRow[]
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.every((event) => event.camera === 'portail')).toBe(true)
    expect((await call(demo, '/events?camera=portail&limit=1')).json as EventRow[]).toHaveLength(1)
    expect((await call(demo, `/events?camera=portail&from=${clock}&to=${clock + 10}`)).json).toEqual([])
    expect(((await call(demo, `/events?camera=portail&from=${clock - 100000}&to=${clock}&limit=x`)).json as EventRow[]).length).toBe(mine.length)
    expect((await call(demo, `/events?camera=portail&from=0&to=${clock - 100000}`)).json).toEqual([])
  })
  it('sauvegarder un événement, qui reçoit un nom fictif, puis le renommer', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/events?saved=1')).json).toEqual([])
    const [{ id }] = (await call(demo, '/events')).json as EventRow[]
    expect((await call(demo, `/clips/${id}/saved`, 'PUT', { saved: true })).status).toBe(200)
    expect(((await call(demo, '/events?saved=1')).json as EventRow[]).map((event) => event.id)).toEqual([id])
    expect(((await call(demo, '/events?saved=1')).json as EventRow[])[0].name).toBe('chat noir et blanc')
    await call(demo, `/clips/${id}/saved`, 'PUT', { saved: false })
    await call(demo, `/clips/${id}/saved`, 'PUT', { saved: true })
    expect(((await call(demo, '/events?saved=1')).json as EventRow[])[0].name).toBe('chat noir et blanc')
    expect((await call(demo, `/clips/${id}/name`, 'PUT', { name: ' renard roux ' })).json).toEqual({ name: 'renard roux' })
    expect((await call(demo, `/clips/${id}/name`, 'PUT', { name: null })).json).toEqual({ name: '' })
    expect((await call(demo, '/clips/nope/saved', 'PUT', { saved: true })).status).toBe(404)
    expect((await call(demo, '/clips/nope/name', 'PUT', { name: 'x' })).status).toBe(404)
  })
  it('marquer un clip lu, puis non lu, partout', async () => {
    const demo = createDemoFetch()
    const [{ id }] = (await call(demo, '/events')).json as EventRow[]
    expect((await call(demo, `/clips/${id}/read`, 'PUT', { read: true })).json).toEqual({ read: true })
    expect(((await call(demo, '/events')).json as EventRow[]).find((event) => event.id === id)?.read).toBe(true)
    expect((await call(demo, `/clips/${id}/read`, 'PUT', { read: 'oui' })).json).toEqual({ read: false })
    expect((await call(demo, '/clips/nope/read', 'PUT', { read: true })).status).toBe(404)
  })
})

describe('routes : les images gardées', () => {
  const clock = 4_000_030
  it('une toutes les 10 s, jamais dans le futur, 9 000 au plus', async () => {
    const demo = createDemoFetch(() => clock)
    expect((await call(demo, `/snapshots?camera=portail&from=${clock - 40}&to=${clock + 1000}`)).json).toEqual([3_999_990, 4_000_000, 4_000_010, 4_000_020, 4_000_030])
    expect((await call(demo, `/snapshots?camera=portail&from=0&to=${clock}`)).json as number[]).toHaveLength(9000)
    expect((await call(demo, '/snapshots?camera=portail')).json as number[]).toHaveLength(9000)
    expect((await call(demo, '/snapshots?camera=ailleurs&from=0&to=100')).json).toEqual([])
    expect((await call(demo, '/snapshots')).json).toEqual([])
    expect((await call(demo, `/snapshots?camera=portail&from=${clock + 100}&to=${clock + 200}`)).json).toEqual([])
  })
  it('une image est toujours la même photo de la caméra, quel que soit l’instant ; seul l’en-tête change', async () => {
    const asked: string[] = []
    const files = (async (input: RequestInfo | URL) => {
      asked.push(String(input))
      return new Response(`photo:${String(input)}`)
    }) as typeof fetch
    const demo = createDemoFetch(() => clock, files)
    const [one, other] = [await demo(`/snapshot?camera=pommier-inverse&at=${clock - 100}`), await demo(`/snapshot?camera=pommier-inverse&at=${clock - 5000}`)]
    expect(one.headers.get('Content-Type')).toBe('image/jpeg')
    expect(one.headers.get('X-Snapshot-At')).toBe('3999930')
    expect(other.headers.get('X-Snapshot-At')).toBe('3995030')
    expect(await one.text()).toBe('photo:/demo/cameras/pommier-inverse.jpg')
    expect(await other.text()).toBe('photo:/demo/cameras/pommier-inverse.jpg')
    expect(asked).toEqual(['/demo/cameras/pommier-inverse.jpg', '/demo/cameras/pommier-inverse.jpg'])
    expect(await (await demo('/frame?camera=portail')).text()).toBe('photo:/demo/cameras/portail.jpg')
    expect((await demo('/frame?camera=ailleurs')).status).toBe(404)
    expect((await demo('/frame')).status).toBe(404)
    expect((await call(demo, '/snapshot?camera=ailleurs&at=10')).status).toBe(404)
    expect((await call(demo, '/snapshot?camera=portail')).status).toBe(404)
    expect((await call(demo, '/snapshot?at=10')).status).toBe(404)
    expect((await call(demo, `/snapshot?camera=portail&at=${clock + 1000}`)).status).toBe(404)
  })
})

describe('routes : enregistrement, zones, repères, zoom', () => {
  it('l’enregistrement à la main', async () => {
    const clock = 5_000_000
    const demo = createDemoFetch(() => clock)
    expect((await call(demo, '/record/portail')).json).toEqual({ recording: false, id: null, started_at: null })
    expect((await call(demo, '/record/portail', 'POST')).status).toBe(200)
    expect((await call(demo, '/record/portail')).json).toEqual({ recording: true, id: 'demo-record-portail-5000000', started_at: clock })
    expect((await call(demo, '/record/portail', 'DELETE')).status).toBe(200)
    expect(((await call(demo, '/record/portail')).json as { recording: boolean }).recording).toBe(false)
    expect((await call(demo, '/record/ailleurs')).status).toBe(404)
    expect((await call(demo, '/record/ailleurs', 'POST')).status).toBe(404)
  })
  it('les zones et les repères', async () => {
    const demo = createDemoFetch()
    const points = [
      { x: 0.1, y: 0.1 },
      { x: 0.9, y: 0.1 },
      { x: 0.5, y: 0.9 },
    ]
    expect((await call(demo, '/zones/portail', 'PUT', { points })).status).toBe(200)
    expect((await call(demo, '/zones')).json).toEqual({ portail: points })
    await call(demo, '/zones/portail', 'PUT', { points: null })
    expect((await call(demo, '/zones')).json).toEqual({})
    expect((await call(demo, '/zones/ailleurs', 'PUT', { points })).status).toBe(404)
    const markers = [{ target: 'potager', x: 0.2, y: 0.3 }]
    expect((await call(demo, '/markers/portail', 'PUT', { markers })).status).toBe(200)
    expect((await call(demo, '/markers')).json).toEqual({ portail: markers })
    await call(demo, '/markers/portail', 'PUT', { markers: null })
    expect((await call(demo, '/markers')).json).toEqual({})
    expect((await call(demo, '/markers/ailleurs', 'PUT', { markers })).status).toBe(404)
  })
  it('le zoom optique n’existe pas dans la démo : 404', async () => {
    expect((await call(createDemoFetch(), '/cameras/portail/zoom')).status).toBe(404)
  })
})
