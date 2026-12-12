import type { AcMode, AcPatch, HueLight, HueRoom, HueSensor, ShutterCommand } from '@/types'
import { CLIP_NAMES, SENSORS } from './data'
import type { DemoReply, DemoState } from './types'

/** Ce qu'une route reçoit : ce que l'adresse a capturé, ses paramètres, le corps JSON, la mémoire de la démo et l'heure (secondes depuis 1970). */
interface Call {
  match: RegExpMatchArray
  url: URL
  body: Record<string, unknown>
  state: DemoState
  now: number
}
type Handler = (call: Call) => DemoReply
export interface Route {
  method: string
  pattern: RegExp
  handle: Handler
}

const reply = (body: unknown = {}, status = 200): DemoReply => ({ status, body })
export const notFound = (): DemoReply => reply({ error: 'inconnu dans la démo' }, 404)
const refused = (): DemoReply => reply({ error: 'valeur refusée' }, 400)

/** Un morceau de l'adresse capturé par la route (le premier, ou le deuxième), décodé. */
const group = (call: Call, index = 1): string => decodeURIComponent(call.match[index])
const numberParam = (url: URL, name: string): number | null => {
  const value = url.searchParams.get(name)
  return value === null || !Number.isFinite(Number(value)) ? null : Number(value)
}

/** L'extinction en douceur des lampes : la luminosité descend jusqu'au minimum, puis la lampe s'éteint à l'heure dite. */
const tickFades = (state: DemoState, now: number): void => {
  for (const [id, fade] of Object.entries(state.fades)) {
    const light = state.lights.find((item) => item.id === id) as HueLight
    const from = fade.from_bri
    const share = Math.min(1, (now - fade.started_at) / fade.duration_seconds)
    if (share >= 1) {
      light.on = false
      light.bri = 1
      delete state.fades[id]
    } else light.bri = Math.max(1, Math.round(from - (from - 1) * share))
  }
}

/** La prise : depuis quand elle est allumée, le temps qu'il reste à son minuteur, et son extinction quand il finit. */
const tickPlug = (state: DemoState, now: number): void => {
  const { plug } = state
  if (plug.on && state.plugEnd !== null && now >= state.plugEnd) {
    state.plug = { ...plug, on: false, onTime: 0, timerSeconds: null }
    state.plugSince = null
    state.plugEnd = null
  } else if (plug.on) {
    state.plug = { ...plug, onTime: Math.floor(now - (state.plugSince as number)), timerSeconds: state.plugEnd === null ? null : Math.ceil(state.plugEnd - now) }
  }
}

/** Les pièces du pont d'après les lampes : une pièce est allumée si une de ses lampes l'est, sa luminosité est celle de la première allumée. */
const hueRooms = (state: DemoState, now: number): HueRoom[] => {
  tickFades(state, now)
  return state.rooms.map((room) => {
    const lights = state.lights.filter((light) => room.lightIds.includes(light.id))
    const lit = lights.find((light) => light.on)
    return { id: room.id, name: room.name, on: lit !== undefined, bri: lit?.bri ?? null, lights }
  })
}

const sensors = (): HueSensor[] =>
  SENSORS.map((sensor) => ({ ...sensor, presence: false, presenceSince: null, dark: sensor.lux < 200, battery: 90, reachable: true }))

/** Les réglages du chauffage et l'état de la règle : la température est celle du détecteur de la cage (54), il fait nuit de 21 h à 7 h. */
const heatingStatus = (state: DemoState, now: number) => {
  const { temperature } = SENSORS.find((sensor) => sensor.id === '54') as (typeof SENSORS)[number]
  const hour = new Date(now * 1000).getHours()
  return { ...state.heating, temperature, night: hour >= 21 || hour < 7, cold: temperature < state.heating.thresholdC }
}

/** Les événements demandés : les sauvegardés, ceux d'une caméra qui touchent la fenêtre (1000 au plus), sinon les 200 derniers. */
const eventsOf = ({ state, url }: Call) => {
  if (url.searchParams.get('saved')) return state.events.filter((event) => event.saved)
  const camera = url.searchParams.get('camera')
  if (camera === null) return state.events.slice(0, 200)
  const [from, to, limit] = [numberParam(url, 'from'), numberParam(url, 'to'), numberParam(url, 'limit') ?? 1000]
  return state.events
    .filter((event) => event.camera === camera && (from === null || (event.ended_at as number) >= from) && (to === null || event.started_at <= to))
    .slice(0, limit)
}

/** Une image gardée toutes les 10 s (comme la vraie frise : `IMAGE_SECONDS`), jamais dans le futur, 9 000 au plus (25 h). */
const SNAPSHOT_STEP = 10
const SNAPSHOT_MAX = 9000
const snapshotTimes = (from: number, to: number, now: number): number[] => {
  const last = Math.floor(Math.min(to, now) / SNAPSHOT_STEP) * SNAPSHOT_STEP
  const first = Math.max(Math.ceil(from / SNAPSHOT_STEP) * SNAPSHOT_STEP, last - (SNAPSHOT_MAX - 1) * SNAPSHOT_STEP)
  return Array.from({ length: Math.max(0, (last - first) / SNAPSHOT_STEP + 1) }, (_, index) => first + index * SNAPSHOT_STEP)
}

const cameraIn = (state: DemoState, name: string): boolean => state.cameras.some((row) => row.camera === name)

export const ROUTES: Route[] = [
  { method: 'GET', pattern: /^\/auth$/, handle: () => reply({ ok: true }) },
  { method: 'GET', pattern: /^\/logout$/, handle: () => reply() },
  { method: 'GET', pattern: /^\/direct$/, handle: ({ state }) => reply(state.cameras) },
  { method: 'GET', pattern: /^\/events$/, handle: (call) => reply(eventsOf(call)) },
  {
    method: 'PUT',
    pattern: /^\/clips\/([^/]+)\/saved$/,
    handle: (call) => {
      const event = call.state.events.find((item) => item.id === group(call))
      if (!event) return notFound()
      event.saved = call.body.saved === true
      // Comme le vrai Claude, qui propose un nom au clip sauvegardé (fictif ici).
      if (event.saved && !event.name) event.name = CLIP_NAMES[call.state.events.indexOf(event) % CLIP_NAMES.length]
      return reply()
    },
  },
  {
    method: 'PUT',
    pattern: /^\/clips\/([^/]+)\/read$/,
    handle: (call) => {
      const event = call.state.events.find((item) => item.id === group(call))
      if (!event) return notFound()
      event.read = call.body.read === true
      return reply({ read: event.read })
    },
  },
  {
    method: 'PUT',
    pattern: /^\/clips\/([^/]+)\/name$/,
    handle: (call) => {
      const event = call.state.events.find((item) => item.id === group(call))
      if (!event) return notFound()
      event.name = typeof call.body.name === 'string' ? call.body.name.trim().slice(0, 60) : ''
      return reply({ name: event.name })
    },
  },
  {
    method: 'GET',
    pattern: /^\/snapshots$/,
    handle: ({ url, state, now }) => {
      const [camera, from, to] = [url.searchParams.get('camera') ?? '', numberParam(url, 'from') ?? 0, numberParam(url, 'to') ?? now]
      return cameraIn(state, camera) ? reply(snapshotTimes(from, to, now)) : reply([])
    },
  },
  {
    method: 'GET',
    pattern: /^\/snapshot$/,
    handle: ({ url, state, now }) => {
      const [camera, at] = [url.searchParams.get('camera') ?? '', numberParam(url, 'at')]
      if (!cameraIn(state, camera) || at === null || at > now + SNAPSHOT_STEP) return notFound()
      const taken = Math.round(at / SNAPSHOT_STEP) * SNAPSHOT_STEP
      // Toujours la même photo, quel que soit l'instant : seul l'en-tête change.
      return { status: 200, body: '', photo: camera, headers: { 'X-Snapshot-At': String(taken) } }
    },
  },
  {
    method: 'GET',
    pattern: /^\/frame$/,
    handle: ({ url, state }) => {
      const camera = url.searchParams.get('camera') ?? ''
      return cameraIn(state, camera) ? { status: 200, body: '', photo: camera } : notFound()
    },
  },
  {
    method: 'GET',
    pattern: /^\/record\/([^/]+)$/,
    handle: (call) => {
      const camera = group(call)
      if (!cameraIn(call.state, camera)) return notFound()
      const current = call.state.recordings[camera]
      return reply(current ? { recording: true, id: current.id, started_at: current.startedAt } : { recording: false, id: null, started_at: null })
    },
  },
  {
    method: 'POST',
    pattern: /^\/record\/([^/]+)$/,
    handle: (call) => {
      const camera = group(call)
      if (!cameraIn(call.state, camera)) return notFound()
      call.state.recordings[camera] = { id: `demo-record-${camera}-${Math.floor(call.now)}`, startedAt: Math.floor(call.now) }
      return reply()
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/record\/([^/]+)$/,
    handle: (call) => {
      delete call.state.recordings[group(call)]
      return reply()
    },
  },
  { method: 'GET', pattern: /^\/zones$/, handle: ({ state }) => reply(state.zones) },
  {
    method: 'PUT',
    pattern: /^\/zones\/([^/]+)$/,
    handle: (call) => {
      const camera = group(call)
      if (!cameraIn(call.state, camera)) return notFound()
      if (Array.isArray(call.body.points)) call.state.zones[camera] = call.body.points as DemoState['zones'][string]
      else delete call.state.zones[camera]
      return reply()
    },
  },
  { method: 'GET', pattern: /^\/markers$/, handle: ({ state }) => reply(state.markers) },
  {
    method: 'PUT',
    pattern: /^\/markers\/([^/]+)$/,
    handle: (call) => {
      const camera = group(call)
      if (!cameraIn(call.state, camera)) return notFound()
      if (Array.isArray(call.body.markers)) call.state.markers[camera] = call.body.markers as DemoState['markers'][string]
      else delete call.state.markers[camera]
      return reply()
    },
  },
  { method: 'GET', pattern: /^\/poe$/, handle: ({ state }) => reply(state.power) },
  {
    method: 'POST',
    pattern: /^\/poe\/([^/]+)$/,
    handle: (call) => {
      const power = call.state.power.find((item) => item.camera === group(call))
      if (!power) return notFound()
      const on = call.body.on === true
      Object.assign(power, { on, powered: on, streaming: on, watts: on ? 4.5 : 0 })
      return reply(power)
    },
  },
  { method: 'GET', pattern: /^\/spotlights$/, handle: ({ state }) => reply(state.spotlights) },
  {
    method: 'PUT',
    pattern: /^\/spotlights\/([^/]+)$/,
    handle: (call) => {
      const spotlight = call.state.spotlights.find((item) => item.camera === group(call))
      if (!spotlight) return notFound()
      if (typeof call.body.on !== 'boolean') return refused()
      spotlight.on = call.body.on
      return reply(spotlight)
    },
  },
  { method: 'POST', pattern: /^\/hue\/lights\/off$/, handle: () => reply({ off: 0, failed: 0 }) },
  { method: 'GET', pattern: /^\/hue$/, handle: ({ state, now }) => reply(hueRooms(state, now)) },
  { method: 'GET', pattern: /^\/hue\/sensors$/, handle: () => reply(sensors()) },
  { method: 'GET', pattern: /^\/hue\/positions$/, handle: () => reply({}) },
  { method: 'GET', pattern: /^\/hue\/automations$/, handle: ({ state }) => reply(state.automations) },
  {
    method: 'PUT',
    pattern: /^\/hue\/automations\/([^/]+)$/,
    handle: (call) => {
      const rule = call.state.automations.find((item) => item.id === group(call))
      if (!rule) return notFound()
      if (typeof call.body.enabled !== 'boolean') return refused()
      rule.enabled = call.body.enabled
      return reply(rule)
    },
  },
  { method: 'GET', pattern: /^\/intrusion$/, handle: ({ state }) => reply(state.intrusion) },
  {
    method: 'PUT',
    pattern: /^\/intrusion$/,
    handle: ({ state, body }) => {
      if (typeof body.active !== 'boolean') return refused()
      state.intrusion = { active: body.active, since: body.active ? Math.floor(Date.now() / 1000) : null }
      return reply(state.intrusion)
    },
  },
  { method: 'GET', pattern: /^\/absence\/car$/, handle: ({ state }) => reply(state.carAbsence) },
  {
    method: 'PUT',
    pattern: /^\/absence\/car$/,
    handle: ({ state, body }) => {
      if (typeof body.enabled !== 'boolean') return refused()
      state.carAbsence = { ...state.carAbsence, enabled: body.enabled }
      return reply(state.carAbsence)
    },
  },
  { method: 'GET', pattern: /^\/absence$/, handle: ({ state }) => reply(state.absence) },
  {
    method: 'PUT',
    pattern: /^\/absence$/,
    handle: ({ state, body }) => {
      if (typeof body.away !== 'boolean') return refused()
      state.absence = { away: body.away, since: body.away ? 1_781_000_000 : null }
      return reply({ ...state.absence, failed: 0 })
    },
  },
  { method: 'GET', pattern: /^\/anti-theft$/, handle: ({ state }) => reply(state.antiTheft) },
  {
    method: 'PUT',
    pattern: /^\/anti-theft$/,
    handle: ({ state, body }) => {
      if (typeof body.enabled !== 'boolean') return refused()
      state.antiTheft = { enabled: body.enabled }
      return reply(state.antiTheft)
    },
  },
  { method: 'GET', pattern: /^\/intrusion\/alert$/, handle: () => reply({ since: null }) },
  { method: 'GET', pattern: /^\/intrusion\/detection$/, handle: ({ state }) => reply(state.motionIntrusion) },
  {
    method: 'PUT',
    pattern: /^\/intrusion\/detection$/,
    handle: ({ state, body }) => {
      if (typeof body.enabled !== 'boolean') return refused()
      state.motionIntrusion = { enabled: body.enabled, siren: typeof body.siren === 'boolean' ? body.siren : state.motionIntrusion.siren }
      return reply(state.motionIntrusion)
    },
  },
  { method: 'GET', pattern: /^\/vacation$/, handle: ({ state }) => reply(state.vacation) },
  {
    method: 'PUT',
    pattern: /^\/vacation$/,
    handle: ({ state, body }) => {
      if (typeof body.enabled !== 'boolean') return refused()
      state.vacation = { enabled: body.enabled, since: body.enabled ? 1_781_000_000 : null }
      return reply({ ...state.vacation, failed: 0 })
    },
  },
  { method: 'GET', pattern: /^\/ac\/schedule$/, handle: ({ state }) => reply(state.acSchedule) },
  {
    method: 'PUT',
    pattern: /^\/ac\/schedule$/,
    handle: ({ state, body }) => {
      if (typeof body.enabled !== 'boolean') return refused()
      state.acSchedule.enabled = body.enabled
      return reply(state.acSchedule)
    },
  },
  { method: 'GET', pattern: /^\/ac\/outdoor-rule$/, handle: ({ state }) => reply(state.acOutdoor) },
  {
    method: 'PUT',
    pattern: /^\/ac\/outdoor-rule$/,
    handle: ({ state, body }) => {
      if (typeof body.enabled !== 'boolean') return refused()
      state.acOutdoor = { ...state.acOutdoor, enabled: body.enabled, step: body.enabled ? 'cold' : null }
      return reply(state.acOutdoor)
    },
  },
  { method: 'GET', pattern: /^\/ai\/automations$/, handle: ({ state }) => reply(state.claude) },
  {
    method: 'PUT',
    pattern: /^\/ai\/automations$/,
    handle: ({ state, body }) => {
      const { recaps, alerts, emptyClips, scan } = body
      for (const flag of [recaps, alerts, emptyClips, scan]) if (flag !== undefined && typeof flag !== 'boolean') return refused()
      Object.assign(state.claude, Object.fromEntries(Object.entries({ recaps, alerts, emptyClips, scan }).filter(([, value]) => value !== undefined)))
      return reply(state.claude)
    },
  },
  {
    method: 'PUT',
    pattern: /^\/hue\/(rooms|lights)\/([^/]+)$/,
    handle: (call) => {
      const { state, body, now } = call
      const id = group(call, 2)
      const ids = call.match[1] === 'rooms' ? state.rooms.find((room) => room.id === id)?.lightIds : state.lights.some((light) => light.id === id) ? [id] : undefined
      if (!ids) return notFound()
      for (const light of state.lights.filter((item) => ids.includes(item.id))) {
        if (typeof body.on === 'boolean') light.on = body.on
        if (typeof body.bri === 'number') light.bri = body.bri
        // Un ordre manuel arrête l'extinction en douceur de la lampe.
        delete state.fades[light.id]
      }
      return reply(hueRooms(state, now))
    },
  },
  {
    method: 'GET',
    pattern: /^\/hue\/lights\/([^/]+)\/fade$/,
    handle: (call) => {
      tickFades(call.state, call.now)
      return reply(call.state.fades[group(call)] ?? { fading: false, ends_at: null })
    },
  },
  {
    method: 'POST',
    pattern: /^\/hue\/lights\/([^/]+)\/fade$/,
    handle: (call) => {
      const id = group(call)
      const light = call.state.lights.find((item) => item.id === id)
      if (!light) return notFound()
      const seconds = 15 * 60
      call.state.fades[id] = { fading: true, ends_at: call.now + seconds, started_at: call.now, duration_seconds: seconds, from_bri: light.bri as number }
      return reply(call.state.fades[id])
    },
  },
  {
    method: 'DELETE',
    pattern: /^\/hue\/lights\/([^/]+)\/fade$/,
    handle: (call) => {
      delete call.state.fades[group(call)]
      return reply({ fading: false, ends_at: null })
    },
  },
  { method: 'GET', pattern: /^\/shutters$/, handle: ({ state }) => reply({ mock: true, shutters: state.shutters }) },
  {
    method: 'POST',
    pattern: /^\/shutters\/([^/]+)$/,
    handle: (call) => {
      const shutter = call.state.shutters.find((item) => item.id === group(call))
      const command = call.body.command
      if (!shutter || (command !== 'up' && command !== 'down' && command !== 'stop')) return notFound()
      Object.assign(shutter, { lastCommand: command as ShutterCommand, lastAt: Math.floor(call.now) })
      return reply(shutter)
    },
  },
  {
    method: 'PUT',
    pattern: /^\/shutters\/([^/]+)\/auto$/,
    handle: (call) => {
      const shutter = call.state.shutters.find((item) => item.id === group(call))
      if (!shutter?.auto) return notFound()
      if (typeof call.body.open === 'boolean') shutter.auto.open = call.body.open
      if (typeof call.body.close === 'boolean') shutter.auto.close = call.body.close
      return reply()
    },
  },
  { method: 'GET', pattern: /^\/ac$/, handle: ({ state }) => reply({ units: state.acUnits }) },
  {
    method: 'POST',
    pattern: /^\/ac\/([^/]+)$/,
    handle: (call) => {
      const unit = call.state.acUnits.find((item) => item.id === group(call))
      if (!unit) return notFound()
      const patch = call.body as AcPatch
      if (typeof patch.on === 'boolean') unit.power = patch.on
      if (typeof patch.mode === 'string') unit.mode = patch.mode as AcMode
      if (typeof patch.temperature === 'number') unit.targetTemp = patch.temperature
      if (typeof patch.fan === 'string') unit.fan = patch.fan
      if (typeof patch.vane === 'string') unit.vane = patch.vane
      if (typeof patch.wideVane === 'string') unit.wideVane = patch.wideVane
      return reply(unit)
    },
  },
  { method: 'GET', pattern: /^\/desk$/, handle: () => reply({ watts: 140, on: true, rssi: -50 }) },
  { method: 'GET', pattern: /^\/fridge$/, handle: ({ state }) => reply({ watts: state.fridgeOn ? 62 : 0, on: state.fridgeOn, rssi: -55 }) },
  {
    method: 'PUT',
    pattern: /^\/fridge$/,
    handle: ({ state, body }) => {
      if (typeof body.on !== 'boolean') return refused()
      state.fridgeOn = body.on
      return reply({ watts: state.fridgeOn ? 62 : 0, on: state.fridgeOn, rssi: -55 })
    },
  },
  {
    method: 'GET',
    pattern: /^\/plug$/,
    handle: ({ state, now }) => {
      tickPlug(state, now)
      return reply(state.plug)
    },
  },
  {
    method: 'POST',
    pattern: /^\/plug$/,
    handle: ({ state, body, now }) => {
      tickPlug(state, now)
      const on = body.on === true
      state.plugSince = on ? (state.plug.on ? (state.plugSince as number) : now) : null
      state.plugEnd = on && typeof body.minutes === 'number' ? now + body.minutes * 60 : null
      state.plug = { ...state.plug, on, offOnMotion: body.offOnMotion === true }
      tickPlug(state, now)
      return reply(state.plug)
    },
  },
  { method: 'GET', pattern: /^\/plug\/heating$/, handle: ({ state, now }) => reply(heatingStatus(state, now)) },
  {
    method: 'PUT',
    pattern: /^\/plug\/heating$/,
    handle: ({ state, body, now }) => {
      const { enabled, thresholdC, minutes, cooldownMinutes, motionGuard } = body
      for (const flag of [enabled, motionGuard]) if (flag !== undefined && typeof flag !== 'boolean') return refused()
      for (const value of [thresholdC, minutes, cooldownMinutes]) if (value !== undefined && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) return refused()
      Object.assign(state.heating, Object.fromEntries(Object.entries({ enabled, thresholdC, minutes, cooldownMinutes, motionGuard }).filter(([, value]) => value !== undefined)))
      return reply(heatingStatus(state, now))
    },
  },
]
