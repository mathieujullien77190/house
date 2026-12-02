import type { AcUnit, CameraPower, CameraRow, HueRoom, HueSensor, PlugState, ShutterInfo } from '@/types'
import { liveSrc, setLiveSources } from '@/lib/live'
import { createDemoFetch, installDemo } from './demoFetch'

const call = async (demo: typeof fetch, path: string, method = 'GET', body?: unknown): Promise<{ status: number; json: unknown }> => {
  const res = await demo(path, { method, body: body === undefined ? undefined : JSON.stringify(body) })
  return { status: res.status, json: await res.json() }
}

describe('demoFetch : les services de la maison', () => {
  it('auth, déconnexion, événements, repères et zones', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/auth')).status).toBe(200)
    expect((await call(demo, '/logout')).status).toBe(200)
    expect((await call(demo, '/events?limit=5')).json as unknown[]).toHaveLength(16)
    expect((await call(demo, '/markers')).json).toEqual({})
    expect((await call(demo, '/zones')).json).toEqual({})
    expect((await call(demo, '/hue/positions')).json).toEqual({})
    expect((await call(demo, '/hue/automations')).json).toHaveLength(3)
  })
  it('huit caméras, une en portrait, une droite, allumées et en direct', async () => {
    const demo = createDemoFetch()
    const cameras = (await call(demo, '/direct')).json as CameraRow[]
    expect(cameras).toHaveLength(8)
    expect(cameras.find((camera) => camera.camera === 'voliere-exterieur')?.orientation).toBe('portrait')
    expect(cameras.find((camera) => camera.camera === 'pommier-inverse')?.orientation).toBe('upright')
    const power = (await call(demo, '/poe')).json as CameraPower[]
    expect(power.every((item) => item.on && item.powered && item.streaming)).toBe(true)
    const off = await call(demo, '/poe/portail', 'POST', { on: false })
    expect(off.json).toMatchObject({ camera: 'portail', on: false, streaming: false, watts: 0 })
    expect(((await call(demo, '/poe')).json as CameraPower[]).find((item) => item.camera === 'portail')?.powered).toBe(false)
    expect((await call(demo, '/poe/portail', 'POST', { on: true })).json).toMatchObject({ watts: 4.5 })
    expect((await call(demo, '/poe/inconnue', 'POST', { on: true })).status).toBe(404)
  })
  it('les lampes : une lampe, puis une pièce, se règlent en mémoire', async () => {
    const demo = createDemoFetch()
    const rooms = (await call(demo, '/hue')).json as HueRoom[]
    expect(rooms.flatMap((room) => room.lights).find((light) => light.id === '26')?.name).toBe('perruche')
    expect(rooms.find((room) => room.name === 'Chambre')).toMatchObject({ on: false, bri: null })
    expect(rooms.find((room) => room.name === 'Salon')).toMatchObject({ on: true, bri: 200 })
    const lit = (await call(demo, '/hue/lights/2', 'PUT', { on: true, bri: 254 })).json as HueRoom[]
    expect(lit.find((room) => room.name === 'Chambre')).toMatchObject({ on: true, bri: 254 })
    const off = (await call(demo, '/hue/rooms/2', 'PUT', { on: false })).json as HueRoom[]
    expect(off.find((room) => room.name === 'Salon')?.on).toBe(false)
    expect(((await call(demo, '/hue/lights/2', 'PUT', { bri: 80 })).json as HueRoom[]).find((room) => room.name === 'Chambre')).toMatchObject({ on: true, bri: 80 })
    expect((await call(demo, '/hue/lights/999', 'PUT', { on: true })).status).toBe(404)
    expect((await call(demo, '/hue/rooms/999', 'PUT', { on: true })).status).toBe(404)
  })
  it('trois détecteurs avec leur température', async () => {
    const sensors = (await call(createDemoFetch(), '/hue/sensors')).json as HueSensor[]
    expect(sensors.map((sensor) => sensor.id)).toEqual(['60', '54', '57'])
    expect(sensors.every((sensor) => sensor.temperature !== null && sensor.reachable)).toBe(true)
    expect(sensors.find((sensor) => sensor.id === '57')?.name).toContain('ext')
    expect(sensors.map((sensor) => sensor.dark)).toEqual([true, false, false])
  })
  it('les volets : un ordre change le dernier ordre', async () => {
    const demo = createDemoFetch()
    const state = (await call(demo, '/shutters')).json as { mock: boolean; shutters: ShutterInfo[] }
    expect(state.mock).toBe(true)
    expect(state.shutters.map((shutter) => shutter.id)).toEqual(['cuisine', 'salon', 'pc', 'porte'])
    const sent = await call(demo, '/shutters/cuisine', 'POST', { command: 'down' })
    expect(sent.json).toMatchObject({ id: 'cuisine', lastCommand: 'down' })
    expect(((await call(demo, '/shutters')).json as typeof state).shutters[0].lastCommand).toBe('down')
    expect((await call(demo, '/shutters/cuisine', 'POST', { command: 'sauter' })).status).toBe(404)
    expect((await call(demo, '/shutters/cave', 'POST', { command: 'up' })).status).toBe(404)
  })
  it('les clims : trois unités, un changement s’applique', async () => {
    const demo = createDemoFetch()
    const { units } = (await call(demo, '/ac')).json as { units: AcUnit[] }
    expect(units.map((unit) => unit.id)).toEqual(['salon', 'chambre-invite', 'chambre-matou'])
    const changed = await call(demo, '/ac/chambre-matou', 'POST', { on: true, mode: 'cool', temperature: 24.5, fan: '2', vane: '3', wideVane: 'left' })
    expect(changed.json).toMatchObject({ power: true, mode: 'cool', targetTemp: 24.5, fan: '2', vane: '3', wideVane: 'left' })
    expect((await call(demo, '/ac/salon', 'POST', {})).json).toMatchObject({ power: true, mode: 'heat', targetTemp: 21 })
    expect((await call(demo, '/ac/cave', 'POST', { on: true })).status).toBe(404)
  })
  it('chaque page repart d’un état neuf', async () => {
    const first = createDemoFetch()
    await call(first, '/plug', 'POST', { on: true })
    expect(((await call(createDemoFetch(), '/plug')).json as PlugState).on).toBe(false)
  })
})

describe('demoFetch : rien ne sort de la page', () => {
  it('un service inconnu de la démo répond 404', async () => {
    const demo = createDemoFetch()
    expect((await call(demo, '/box')).status).toBe(404)
    expect((await call(demo, '/auth', 'DELETE')).status).toBe(404)
  })
  it('une requête hors de la maison est refusée sur place', async () => {
    const demo = createDemoFetch()
    await expect(demo('https://api.open-meteo.com/v1/forecast?latitude=1')).rejects.toThrow(TypeError)
    await expect(demo('https://exemple.test/direct')).rejects.toThrow(TypeError)
    await expect(demo('/assets/index.js')).rejects.toThrow(TypeError)
    await expect(demo('/directeur')).rejects.toThrow(TypeError)
  })
  it('accepte une URL et une Request, la méthode vient de l’une ou de l’autre', async () => {
    const demo = createDemoFetch()
    expect((await demo(new URL('/plug', window.location.href))).status).toBe(200)
    const request = new Request(new URL('/plug', window.location.href).href, { method: 'POST', body: '{"on":true}' })
    expect((await demo(request)).status).toBe(200)
    expect((await demo(new Request(new URL('/plug', window.location.href).href))).status).toBe(200)
  })
  it('un corps illisible ou qui n’est pas un objet est ignoré', async () => {
    const demo = createDemoFetch()
    for (const body of ['pas du json', '12']) {
      const res = await demo('/plug', { method: 'POST', body })
      expect(((await res.json()) as PlugState).on).toBe(false)
    }
    expect(((await (await demo('/plug', { method: 'POST', body: new Blob(['x']) })).json()) as PlugState).on).toBe(false)
  })
  it('installDemo remplace le fetch de la page', async () => {
    vi.stubGlobal('fetch', vi.fn())
    const before = window.fetch
    installDemo()
    expect(window.fetch).not.toBe(before)
    expect((await window.fetch('/auth')).status).toBe(200)
    expect(liveSrc('portail')).toBe('/demo/cameras/portail.jpg')
    setLiveSources(null)
  })
})

describe('demoFetch : les photos fixes', () => {
  const files = vi.fn(async (input: RequestInfo | URL) => new Response(`fichier:${String(input)}`))
  beforeEach(() => files.mockClear())
  it('une photo de demo/cameras/ de la même origine est chargée', async () => {
    const demo = createDemoFetch(undefined, files as unknown as typeof fetch)
    expect(await (await demo('/demo/cameras/portail.jpg')).text()).toBe('fichier:/demo/cameras/portail.jpg')
    expect(await (await demo(new URL('/demo/cameras/pommier-inverse.jpg', window.location.href))).text()).toBe('fichier:/demo/cameras/pommier-inverse.jpg')
  })
  it('tout autre fichier est refusé sur place, sans rien charger', async () => {
    const demo = createDemoFetch(undefined, files as unknown as typeof fetch)
    for (const path of ['/demo/data.json', '/demo/cameras/portail.png', '/demo/cameras/sous/portail.jpg', '/demo/cameras/../index.html', '/assets/index.js', '/maison/demo/cameras/portail.jpg', 'https://exemple.test/demo/cameras/portail.jpg'])
      await expect(demo(path)).rejects.toThrow(TypeError)
    expect(files).not.toHaveBeenCalled()
  })
  it('sans fonction de chargement, la photo vient du fetch de la page', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('page')))
    expect(await (await createDemoFetch()('/demo/cameras/potager.jpg')).text()).toBe('page')
    vi.unstubAllGlobals()
  })
  it('un instant, deux instants : la même photo ; une caméra inconnue : 404', async () => {
    const demo = createDemoFetch(() => 1_000_000, files as unknown as typeof fetch)
    const [a, b] = [await (await demo('/snapshot?camera=potager&at=999000')).text(), await (await demo('/snapshot?camera=potager&at=999900')).text()]
    expect(a).toBe(b)
    expect((await demo('/snapshot?camera=ailleurs&at=999000')).status).toBe(404)
  })
})
