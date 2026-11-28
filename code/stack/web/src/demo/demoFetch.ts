import type { AcMode, AcPatch, HueRoom, HueSensor, ShutterCommand } from '@/types'
import { API_PREFIXES, SENSORS, createDemoState } from './data'
import type { DemoReply, DemoState } from './types'

type Handler = (match: RegExpMatchArray, body: Record<string, unknown>, state: DemoState) => DemoReply
interface Route {
  method: string
  pattern: RegExp
  handle: Handler
}

const reply = (body: unknown = {}, status = 200): DemoReply => ({ status, body })
const notFound = (): DemoReply => reply({ error: 'inconnu dans la démo' }, 404)

/** Les pièces du pont d'après les lampes : une pièce est allumée si une de ses lampes l'est, sa luminosité est celle de la première allumée. */
const hueRooms = (state: DemoState): HueRoom[] =>
  state.rooms.map((room) => {
    const lights = state.lights.filter((light) => room.lightIds.includes(light.id))
    const lit = lights.find((light) => light.on)
    return { id: room.id, name: room.name, on: lit !== undefined, bri: lit?.bri ?? null, lights }
  })

const sensors = (): HueSensor[] =>
  SENSORS.map((sensor) => ({ ...sensor, presence: false, presenceSince: null, dark: sensor.lux < 200, battery: 90, reachable: true }))

const now = (): number => Math.floor(Date.now() / 1000)

const ROUTES: Route[] = [
  { method: 'GET', pattern: /^\/auth$/, handle: () => reply({ ok: true }) },
  { method: 'GET', pattern: /^\/logout$/, handle: () => reply() },
  { method: 'GET', pattern: /^\/direct$/, handle: (_, __, state) => reply(state.cameras) },
  { method: 'GET', pattern: /^\/events$/, handle: () => reply([]) },
  { method: 'GET', pattern: /^\/markers$/, handle: () => reply({}) },
  { method: 'GET', pattern: /^\/zones$/, handle: () => reply({}) },
  { method: 'GET', pattern: /^\/poe$/, handle: (_, __, state) => reply(state.power) },
  {
    method: 'POST',
    pattern: /^\/poe\/([^/]+)$/,
    handle: (match, body, state) => {
      const power = state.power.find((item) => item.camera === decodeURIComponent(match[1]))
      if (!power) return notFound()
      const on = body.on === true
      Object.assign(power, { on, powered: on, streaming: on, watts: on ? 4.5 : 0 })
      return reply(power)
    },
  },
  { method: 'GET', pattern: /^\/hue$/, handle: (_, __, state) => reply(hueRooms(state)) },
  { method: 'GET', pattern: /^\/hue\/sensors$/, handle: () => reply(sensors()) },
  { method: 'GET', pattern: /^\/hue\/positions$/, handle: () => reply({}) },
  { method: 'GET', pattern: /^\/hue\/automations$/, handle: () => reply([]) },
  {
    method: 'PUT',
    pattern: /^\/hue\/(rooms|lights)\/([^/]+)$/,
    handle: (match, body, state) => {
      const id = decodeURIComponent(match[2])
      const ids = match[1] === 'rooms' ? state.rooms.find((room) => room.id === id)?.lightIds : state.lights.some((light) => light.id === id) ? [id] : undefined
      if (!ids) return notFound()
      for (const light of state.lights.filter((item) => ids.includes(item.id))) {
        if (typeof body.on === 'boolean') light.on = body.on
        if (typeof body.bri === 'number') light.bri = body.bri
      }
      return reply(hueRooms(state))
    },
  },
  { method: 'GET', pattern: /^\/shutters$/, handle: (_, __, state) => reply({ mock: true, shutters: state.shutters }) },
  {
    method: 'POST',
    pattern: /^\/shutters\/([^/]+)$/,
    handle: (match, body, state) => {
      const shutter = state.shutters.find((item) => item.id === decodeURIComponent(match[1]))
      const command = body.command
      if (!shutter || (command !== 'up' && command !== 'down' && command !== 'stop')) return notFound()
      Object.assign(shutter, { lastCommand: command as ShutterCommand, lastAt: now() })
      return reply(shutter)
    },
  },
  { method: 'GET', pattern: /^\/ac$/, handle: (_, __, state) => reply({ units: state.acUnits }) },
  {
    method: 'POST',
    pattern: /^\/ac\/([^/]+)$/,
    handle: (match, body, state) => {
      const unit = state.acUnits.find((item) => item.id === decodeURIComponent(match[1]))
      if (!unit) return notFound()
      const patch = body as AcPatch
      if (typeof patch.on === 'boolean') unit.power = patch.on
      if (typeof patch.mode === 'string') unit.mode = patch.mode as AcMode
      if (typeof patch.temperature === 'number') unit.targetTemp = patch.temperature
      if (typeof patch.fan === 'string') unit.fan = patch.fan
      if (typeof patch.vane === 'string') unit.vane = patch.vane
      if (typeof patch.wideVane === 'string') unit.wideVane = patch.wideVane
      return reply(unit)
    },
  },
  { method: 'GET', pattern: /^\/plug$/, handle: (_, __, state) => reply(state.plug) },
  {
    method: 'POST',
    pattern: /^\/plug$/,
    handle: (_, body, state) => {
      const on = body.on === true
      state.plug = {
        ...state.plug,
        on,
        onTime: on ? 60 : 0,
        timerSeconds: on && typeof body.minutes === 'number' ? body.minutes * 60 : null,
        offOnMotion: body.offOnMotion === true,
      }
      return reply(state.plug)
    },
  },
]

const methodOf = (input: RequestInfo | URL, init?: RequestInit): string => (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()

const urlOf = (input: RequestInfo | URL): URL => new URL(input instanceof Request ? input.url : String(input), window.location.href)

const bodyOf = (init?: RequestInit): Record<string, unknown> => {
  if (typeof init?.body !== 'string') return {}
  try {
    const parsed: unknown = JSON.parse(init.body)
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

const isApiPath = (path: string): boolean => API_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))

/**
 * Le `fetch` de la démo : toute requête vers un service de House API est servie sur place, avec des données fictives gardées en mémoire (ce que la vue 3D change : lampes, volets, clims, prise, caméras) ;
 * un service inconnu répond 404. Toute autre requête (météo, autre site, fichier) est refusée sur place, comme un réseau coupé : rien ne sort de la page.
 */
export const createDemoFetch = (): typeof fetch => {
  const state = createDemoState()
  return async (input, init) => {
    const url = urlOf(input)
    if (url.origin !== window.location.origin || !isApiPath(url.pathname)) throw new TypeError('Failed to fetch (démo : aucune requête ne sort de la page)')
    const method = methodOf(input, init)
    const route = ROUTES.find((candidate) => candidate.method === method && candidate.pattern.test(url.pathname))
    const answer = route ? route.handle(url.pathname.match(route.pattern) as RegExpMatchArray, bodyOf(init), state) : notFound()
    return new Response(JSON.stringify(answer.body), { status: answer.status, headers: { 'Content-Type': 'application/json' } })
  }
}

/** Remplace le `fetch` de la page par celui de la démo (avant le premier rendu). */
export const installDemo = (): void => {
  window.fetch = createDemoFetch()
}
