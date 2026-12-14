// La page de House Sync (port 8081) : les fichiers de la page React compilée (publics), la session par cookie, et les services de
// données derrière elle (réglages, vue d'ensemble, tables, clips, machine, Docker, réseau, Hue, fichiers du disque backup).
import { recordHeating } from './heatingLog.ts'
import { recordShutter } from './shutterLog.ts'
import { recordOpening } from './openingLog.ts'
import { timingSafeEqual } from 'node:crypto'
import { createReadStream, existsSync, readFileSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import { createServer as createHttpServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { createServer as createHttpsServer, type Server as HttpsServer } from 'node:https'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { messageOf, seconds, type Context } from './context.ts'
import type { Config } from './config.ts'
import { clipCameras, clipFilterParams, filterClips, filterParams, groupClips, listBackup, pageParams, paginate, readDiskSpace, readTable, summarizeTables, sumSize } from './data.ts'
import { ORIENTATIONS } from './database.ts'
import { readDocker } from './docker.ts'
import { mergeLanAccess, readLanAccess, writeLanAccess } from './lanAccess.ts'
import { clearIntrusionAlert, readIntrusionAlert } from './intrusionAlert.ts'
import { CATCH_UP_SECONDS } from './sunsetLights.ts'
import { mergeServos, readServos, SERVO_COMMANDS, writeServos } from './servos.ts'
import { createServoTester } from './servoTest.ts'
import { readHueBridge } from './hue.ts'
import type { HueLog } from './hueLog.ts'
import { intSetting, readJsonObject, sendJson } from './http.ts'
import { createAttemptLimiter } from './attempts.ts'
import { readNetwork } from './network.ts'
import { readAcEnergy } from './acEnergy.ts'
import { readCameraEnergy } from './cameraEnergy.ts'
import { readHeatingEnergy } from './heatingEnergy.ts'
import { readTemperatures } from './temperatureLog.ts'
import { readLampEnergy } from './lampEnergy.ts'
import { readMachineEnergy } from './machineEnergy.ts'
import { readDeskEnergy, readFridgeEnergy, readRackEnergy, readRackInside, readTvEnergy, readWasherEnergy } from './rackEnergy.ts'
import { HEATING_RUNS_MAX_SECONDS, readEnergySeries, readHeatingRuns } from './energySeries.ts'
import type { LivePoint } from './liveSeries.ts'
import { TV_OFF_WATTS, type ApiTarget } from './power.ts'
import { parseRange } from './range.ts'
import { readSavedIds } from './savedClips.ts'
import { createToken, isValidToken, sessionCookie } from './session.ts'
import { CLIP_MODES, MAX_LIVE_FPS, MAX_RETENTION_DAYS, MAX_MOTION_SECONDS, MAX_FOLIAGE_ZONES, MAX_SENSITIVITY, MAX_STREAK_HEIGHT, MAX_STREAK_ZONES, MIN_STREAK_HEIGHT, MIN_MOTION_SECONDS, MIN_RETENTION_DAYS, MIN_SENSITIVITY, RAIN_MODES } from './settings.ts'
import { readSpecs } from './specs.ts'
import { readSystem } from './system.ts'

/** Une clé plus courte n'ouvre aucune session : la page reste fermée tant que HOUSE_KEY n'est pas réglée. */
const MIN_KEY_LENGTH = 8
const SESSION_COOKIE = 'house_sync'

// Les fichiers de la page React compilée (dossier web), publics : les données, elles, sont derrière la session.
const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
}

// Un clip ou une image du disque backup : seulement clips/<caméra>/<id>.mp4 ou snapshots/<caméra>/<t>.jpg.
const BACKUP_FILE = /^\/files\/((?:clips\/[\w-]+\/[\w.-]+\.mp4)|(?:snapshots\/[\w-]+\/\d+\.jpg))$/

/** La cible de l'API (pour la consommation PoE des caméras), ou null si elle n'est pas configurée. */
export const apiTargetOf = (config: Config): ApiTarget | null =>
  config.apiUrl && config.houseKey && existsSync(config.apiCaFile)
    ? { url: config.apiUrl, key: config.houseKey, ca: readFileSync(config.apiCaFile, 'utf8'), servername: config.apiServername }
    : null

/** La dernière puissance connue (W) que les relevés de chaque minute gardent en mémoire : par caméra, par lampe, et du processeur (null : pas encore de relevé). */
export interface CurrentWatts {
  cameras: () => Map<string, number>
  lamps: () => Map<string, number>
  machine: () => number | null
  /** Chaque caméra mesurée, chaque lampe : allumée en ce moment ? (absente : inconnu). */
  cameraOn: () => Map<string, boolean>
  lampOn: () => Map<string, boolean>
  /** Les pompes à chaleur, par identifiant d'unité : puissance, allumée, nom affiché. */
  ac: () => Map<string, number>
  acOn: () => Map<string, boolean>
  acNames: () => Map<string, string>
  /** La baie réseau (prise Tapo) : puissance mesurée ; null ou absente : pas de relevé. */
  rack?: () => number | null
  /** Le frigo (prise Tapo) : puissance mesurée ; null ou absente : pas de relevé. */
  fridge?: () => number | null
  /** Le bureau (prise Tapo) : puissance mesurée ; null ou absente : pas de relevé. */
  desk?: () => number | null
  /** La machine à laver (prise Tapo) : puissance mesurée ; null ou absente : pas de relevé. */
  washer?: () => number | null
  /** La box télé et la télé (estimées d'après l'état de la box) ; null ou absente : pas de relevé. */
  tv?: () => number | null
  /** Le chauffage de la volière : puissance mesurée par sa prise ; null ou absente : pas de mesure (on garde l'estimation du journal). */
  heating?: () => number | null
}

const CLIPS_LISTING_MS = 30_000
const SNAPSHOTS_LISTING_MS = 5 * 60_000

export const createPage = (ctx: Context, deps: { hueLog: Pick<HueLog, 'list' | 'command'>; resetLiveFpsCheck: () => void; watts: CurrentWatts; sunsetNext: () => number | null; live: () => LivePoint[] }) => {
  const { db, config, settings } = ctx
  const { hueLog, resetLiveFpsCheck, watts, sunsetNext, live } = deps
  const testServo = createServoTester({ fetch: ctx.fetch })
  const dataDir = config.dataDir
  const webDir = config.webDir

  // Les sessions : un cookie signé avec la clé et daté (session.ts), rien en mémoire.
  const hasSession = (token: string): boolean => config.houseKey.length >= MIN_KEY_LENGTH && isValidToken(config.houseKey, token, seconds(ctx))

  /** Les essais de clé ratés sur la page : 10 par adresse et par 15 minutes, puis 429. */
  const loginAttempts = createAttemptLimiter(10, 15 * 60_000, ctx.now)

  const hasValidKey = (given: string): boolean => {
    const a = Buffer.from(given)
    const b = Buffer.from(config.houseKey)
    return config.houseKey.length >= MIN_KEY_LENGTH && a.length === b.length && timingSafeEqual(a, b)
  }

  const sessionOf = (req: IncomingMessage): string => {
    const cookie = (req.headers.cookie ?? '').split(';').map((c) => c.trim()).find((c) => c.startsWith(`${SESSION_COOKIE}=`))
    return cookie ? cookie.slice(SESSION_COOKIE.length + 1) : ''
  }

  const sendStatic = async (res: ServerResponse, pathname: string): Promise<void> => {
    const file = resolve(webDir, `.${pathname === '/' ? '/index.html' : pathname}`)
    if (!file.startsWith(webDir + sep)) return sendJson(res, 404, { error: 'not found' })
    try {
      const content = await readFile(file)
      res.writeHead(200, { 'Content-Type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream' })
      res.end(content)
    } catch {
      sendJson(res, 404, { error: 'not found' })
    }
  }

  // Un fichier du disque backup, par morceaux si le navigateur le demande (Range) : un téléphone lit la vidéo sans la
  // télécharger en entier et s'y déplace ; sans cela, il attend les 30 Mo (et l'iPhone refuse).
  const sendBackupFile = async (res: ServerResponse, relativePath: string, rangeHeader: string | undefined): Promise<void> => {
    try {
      const path = `${dataDir}/${relativePath}`
      const { size } = await stat(path)
      const type = relativePath.endsWith('.jpg') ? 'image/jpeg' : 'video/mp4'
      const range = parseRange(rangeHeader, size)
      if (range === 'invalid') {
        res.writeHead(416, { 'Content-Range': `bytes */${size}` })
        return void res.end()
      }
      if (range) {
        res.writeHead(206, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Range': `bytes ${range.start}-${range.end}/${size}`, 'Content-Length': range.end - range.start + 1 })
        return await pipeline(createReadStream(path, { start: range.start, end: range.end }), res)
      }
      res.writeHead(200, { 'Content-Type': type, 'Accept-Ranges': 'bytes', 'Content-Length': size })
      await pipeline(createReadStream(path), res)
    } catch {
      // Avant l'en-tête : introuvable ; après (lecture coupée, client parti) : on ferme, il n'y a plus rien à dire.
      if (res.headersSent) res.destroy()
      else sendJson(res, 404, { error: 'not found' })
    }
  }

  // Les listes du disque backup (des milliers de fichiers à parcourir et à mesurer : 2 à 3 s) sont gardées un moment : les clips 30 s, les images 5 min.
  // Les clips et les images sont listés à part (le parcours de `clips/` ne touche pas aux 130 000 images).
  const listings = new Map<string, { at: number; files: Awaited<ReturnType<typeof listBackup>> }>()
  const listing = async (folder: 'clips' | 'snapshots', ttlMs: number) => {
    const kept = listings.get(folder)
    if (kept && ctx.now() - kept.at < ttlMs) return kept.files
    const files = await listBackup(`${dataDir}/${folder}`, `${folder}/`)
    listings.set(folder, { at: ctx.now(), files })
    return files
  }

  // Ce que la page affiche : la base (tables, nombre de lignes, taille) et le disque backup (clips, images toutes les 10 s). Sans `full`, le disque backup
  // n'est pas parcouru (des milliers de fichiers) : seuls le chemin et la base sont rendus, les chiffres du disque sont à zéro.
  const overview = async (full = true) => {
    const clips = full ? await listing('clips', CLIPS_LISTING_MS) : []
    const snapshots = full ? await listing('snapshots', SNAPSHOTS_LISTING_MS) : []
    const dbSize = await stat(`${dataDir}/events.db`).then((s) => s.size).catch(() => 0)
    const disk = full ? await readDiskSpace(dataDir) : { total: 0, free: 0, reserved: 0 }
    return {
      database: { path: `${dataDir}/events.db`, size: dbSize, tables: summarizeTables(db) },
      backup: {
        path: dataDir,
        clips: { count: clips.length, size: sumSize(clips) },
        snapshots: { count: snapshots.length, size: sumSize(snapshots) },
        disk,
      },
    }
  }

  // L'allumage au coucher du soleil : l'interrupteur, les lampes, le décalage et la prochaine heure prévue (null : coupé ; ISO UTC).
  const sunsetBody = () => {
    const next = sunsetNext()
    return { enabled: settings.sunsetLightsEnabled(), lights: config.sunsetLights, offset_minutes: config.sunsetOffsetMinutes, next_run: next === null ? null : new Date(next * 1000).toISOString(), catch_up_minutes: CATCH_UP_SECONDS / 60 }
  }

  // Les services derrière la session : vue d'ensemble, une page d'une table, une page des clips, un fichier.
  const service = async (res: ServerResponse, pathname: string, params: URLSearchParams, rangeHeader: string | undefined) => {
    if (pathname === '/api/servos') return sendJson(res, 200, readServos(db))
    if (pathname === '/api/intrusion-alert') return sendJson(res, 200, readIntrusionAlert(db))
    if (pathname === '/api/lan-access') return sendJson(res, 200, { ...readLanAccess(db), address: config.lanPageUrl })
    if (pathname === '/api/sunset-lights') return sendJson(res, 200, sunsetBody())
    if (pathname === '/api/settings') return sendJson(res, 200, settings.knownCameras().map((camera) => settings.cameraSettings(camera)))
    if (pathname === '/api/overview') return sendJson(res, 200, await overview(params.get('part') !== 'database'))
    if (pathname === '/api/docker') return sendJson(res, 200, await readDocker(config.dockerFile, config.composeFile))
    if (pathname === '/api/specs') return sendJson(res, 200, await readSpecs())
    if (pathname === '/api/hue') return sendJson(res, 200, await readHueBridge(config.hueAddress))
    if (pathname === '/api/hue-log') return sendJson(res, 200, hueLog.list(params))
    if (pathname === '/api/network') return sendJson(res, 200, await readNetwork())
    if (pathname === '/api/system') return sendJson(res, 200, await readSystem())
    if (pathname === '/api/camera-energy') {
      const energy = readCameraEnergy(db)
      const current = watts.cameras()
      const on = watts.cameraOn()
      return sendJson(res, 200, { ...energy, cameras: energy.cameras.map((c) => ({ ...c, watts: current.get(c.camera) ?? null, on: on.get(c.camera) ?? null })) })
    }
    if (pathname === '/api/lamp-energy') {
      const energy = readLampEnergy(db)
      const current = watts.lamps()
      const on = watts.lampOn()
      return sendJson(res, 200, { ...energy, lamps: energy.lamps.map((l) => ({ ...l, watts: current.get(l.lamp) ?? null, on: on.get(l.lamp) ?? null })) })
    }
    if (pathname === '/api/ac-energy') {
      const energy = readAcEnergy(db)
      const current = watts.ac()
      const on = watts.acOn()
      const names = watts.acNames()
      return sendJson(res, 200, { ...energy, units: energy.units.map((u) => ({ ...u, name: names.get(u.unit) ?? u.unit, watts: current.get(u.unit) ?? null, on: on.get(u.unit) ?? null })) })
    }
    if (pathname === '/api/temperatures') return sendJson(res, 200, { points: readTemperatures(db, Math.floor(Date.now() / 1000), Math.min(366, Math.max(1, Number(params.get('days')) || 7))) })
    if (pathname === '/api/heating-energy') {
      const energy = readHeatingEnergy(db)
      const measured = watts.heating?.() ?? null
      const current = measured ?? energy.watts
      return sendJson(res, 200, { ...energy, watts: current, on: current > 0 })
    }
    if (pathname === '/api/machine-energy') {
      const current = watts.machine()
      return sendJson(res, 200, { ...readMachineEnergy(db), watts: current, on: current !== null })
    }
    if (pathname === '/api/energy-live') return sendJson(res, 200, { points: live() })
    if (pathname === '/api/energy-series') {
      // La fenêtre demandée (secondes) ; par défaut les 7 derniers jours.
      const now = Math.floor(Date.now() / 1000)
      const to = Number(params.get('to')) || now
      const from = Number(params.get('from')) || to - 7 * 86_400
      // Les chauffes une à une (pics du chauffage) ; leurs mesures détaillées seulement pour une fenêtre courte.
      const runs = readHeatingRuns(db, Math.min(from, to), to, to - Math.min(from, to) <= HEATING_RUNS_MAX_SECONDS)
      return sendJson(res, 200, { points: readEnergySeries(db, Math.min(from, to), to), runs })
    }
    if (pathname === '/api/tv-energy') {
      const current = watts.tv?.() ?? null
      return sendJson(res, 200, { ...readTvEnergy(db), watts: current, on: current === null ? null : current > TV_OFF_WATTS })
    }
    if (pathname === '/api/washer-energy') {
      const current = watts.washer?.() ?? null
      return sendJson(res, 200, { ...readWasherEnergy(db), watts: current, on: current === null ? null : true })
    }
    if (pathname === '/api/desk-energy') {
      const current = watts.desk?.() ?? null
      return sendJson(res, 200, { ...readDeskEnergy(db), watts: current, on: current === null ? null : true })
    }
    if (pathname === '/api/fridge-energy') {
      const current = watts.fridge?.() ?? null
      return sendJson(res, 200, { ...readFridgeEnergy(db), watts: current, on: current === null ? null : true })
    }
    if (pathname === '/api/rack-energy') {
      const current = watts.rack?.() ?? null
      return sendJson(res, 200, { ...readRackEnergy(db), inside: readRackInside(db), watts: current, on: current === null ? null : true })
    }
    if (pathname === '/api/table') {
      const { page, size } = pageParams(params)
      const result = readTable(db, params.get('name') ?? '', page, size, filterParams(params))
      return result ? sendJson(res, 200, result) : sendJson(res, 404, { error: 'unknown table' })
    }
    if (pathname === '/api/clips') {
      const { page, size } = pageParams(params)
      const all = groupClips(await listing('clips', CLIPS_LISTING_MS))
      const wanted = clipFilterParams(params)
      // Sauvegardés ou non : la liste écrite par l'API ; illisible, elle compte pour vide (rien n'est montré comme sauvegardé).
      const saved = wanted.saved ? { ids: (readSavedIds(db)) ?? new Set<string>(), keep: wanted.saved === 'saved' } : undefined
      const shown = filterClips(all, { camera: wanted.camera, from: wanted.from, to: wanted.to, saved })
      return sendJson(res, 200, { ...paginate(shown, page, size), cameras: clipCameras(all) })
    }
    const file = BACKUP_FILE.exec(pathname)
    if (file) return sendBackupFile(res, file[1], rangeHeader)
    sendJson(res, 404, { error: 'not found' })
  }

  const route = async (req: IncomingMessage, res: ServerResponse) => {
    const { pathname, searchParams } = new URL(req.url ?? '/', 'http://localhost')
    if (req.method === 'POST' && pathname === '/login') {
      const ip = req.socket.remoteAddress ?? ''
      if (loginAttempts.isBlocked(ip)) return sendJson(res, 429, { error: 'too many attempts' })
      // La clé arrive en JSON ({ key }) ; la session est un cookie signé de 30 jours, la clé n'est pas gardée par le navigateur.
      const login = await readJsonObject(req)
      const key = typeof login?.key === 'string' ? login.key : ''
      if (!hasValidKey(key)) {
        loginAttempts.fail(ip)
        return sendJson(res, 401, { error: 'invalid key' })
      }
      loginAttempts.clear(ip)
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(SESSION_COOKIE, createToken(config.houseKey, seconds(ctx))) })
    }
    if (req.method === 'POST' && pathname === '/logout') {
      return sendJson(res, 200, { ok: true }, { 'Set-Cookie': sessionCookie(SESSION_COOKIE, '') })
    }
    // POST /api/journal/heating | shutters | lights | openings : House API envoie chaque activation du chauffage, chaque ordre de volet et chaque ouverture ou fermeture, que House Sync range dans sa base (seul écrivain des journaux) ; chaque ordre de lampe `{target}` n'est pas rangé : il sert à dire d'où vient le changement vu par le pont. Clé en en-tête (X-House-Key) ou session.
    if (req.method === 'POST' && (pathname === '/api/journal/heating' || pathname === '/api/journal/shutters' || pathname === '/api/journal/lights' || pathname === '/api/journal/openings')) {
      const given = req.headers['x-house-key']
      if (!(typeof given === 'string' && hasValidKey(given)) && !hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      const body = await readJsonObject(req)
      if (!body) return sendJson(res, 400, { error: 'invalid JSON' })
      if (pathname.endsWith('/lights')) {
        const target = typeof body.target === 'string' && /^\/(lights|groups)\/\d{1,4}$/.test(body.target) ? body.target : null
        if (target) hueLog.command(target)
        return sendJson(res, 200, { stored: target !== null })
      }
      const record = pathname.endsWith('/heating') ? recordHeating : pathname.endsWith('/openings') ? recordOpening : recordShutter
      const stored = record(db, body)
      return sendJson(res, 200, { stored })
    }
    // PUT /api/settings : { camera, clips_mode?, orientation?, live_fps?, light_fps?, live_fps_mobile?, light_fps_mobile?, motion_sensitivity?, motion_min_seconds?, rain_mode?, wind_mode?, fog_mode?, … }, derrière la session.
    // Plus de `snapshot_seconds` (1er déc 2026 : une image toutes les 10 s pour toutes les caméras) : une ancienne page qui l'envoie encore n'est pas refusée, il est ignoré.
    if (req.method === 'PUT' && pathname === '/api/settings') {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      const body = await readJsonObject(req)
      if (!body) return sendJson(res, 400, { error: 'invalid JSON' })
      const camera = typeof body.camera === 'string' ? body.camera : ''
      if (!settings.knownCameras().includes(camera)) return sendJson(res, 404, { error: 'unknown camera' })
      const current = settings.cameraSettings(camera)
      const mode = body.clips_mode === undefined ? current.clips_mode : body.clips_mode
      if (typeof mode !== 'string' || !CLIP_MODES.includes(mode)) return sendJson(res, 400, { error: `clips_mode must be one of ${CLIP_MODES.join(', ')}` })
      const fps = intSetting(body.live_fps, current.live_fps, 1, MAX_LIVE_FPS)
      if (fps === null) return sendJson(res, 400, { error: `live_fps must be an integer from 1 to ${MAX_LIVE_FPS}` })
      const light = intSetting(body.light_fps, current.light_fps, 1, MAX_LIVE_FPS)
      if (light === null) return sendJson(res, 400, { error: `light_fps must be an integer from 1 to ${MAX_LIVE_FPS}` })
      const fpsMobile = intSetting(body.live_fps_mobile, current.live_fps_mobile, 1, MAX_LIVE_FPS)
      if (fpsMobile === null) return sendJson(res, 400, { error: `live_fps_mobile must be an integer from 1 to ${MAX_LIVE_FPS}` })
      const lightMobile = intSetting(body.light_fps_mobile, current.light_fps_mobile, 1, MAX_LIVE_FPS)
      if (lightMobile === null) return sendJson(res, 400, { error: `light_fps_mobile must be an integer from 1 to ${MAX_LIVE_FPS}` })
      const sensitivity = intSetting(body.motion_sensitivity, current.motion_sensitivity, MIN_SENSITIVITY, MAX_SENSITIVITY)
      if (sensitivity === null) return sendJson(res, 400, { error: `motion_sensitivity must be an integer from ${MIN_SENSITIVITY} to ${MAX_SENSITIVITY}` })
      const minSeconds = intSetting(body.motion_min_seconds, current.motion_min_seconds, MIN_MOTION_SECONDS, MAX_MOTION_SECONDS)
      if (minSeconds === null) return sendJson(res, 400, { error: `motion_min_seconds must be an integer from ${MIN_MOTION_SECONDS} to ${MAX_MOTION_SECONDS}` })
      const orientation = body.orientation === undefined ? current.orientation : body.orientation
      if (typeof orientation !== 'string' || !ORIENTATIONS.includes(orientation)) return sendJson(res, 400, { error: `orientation must be one of ${ORIENTATIONS.join(', ')}` })
      const rain = body.rain_mode === undefined ? current.rain_mode : body.rain_mode
      if (typeof rain !== 'string' || !RAIN_MODES.includes(rain)) return sendJson(res, 400, { error: `rain_mode must be one of ${RAIN_MODES.join(', ')}` })
      const wind = body.wind_mode === undefined ? current.wind_mode : body.wind_mode
      if (typeof wind !== 'string' || !RAIN_MODES.includes(wind)) return sendJson(res, 400, { error: `wind_mode must be one of ${RAIN_MODES.join(', ')}` })
      const fog = body.fog_mode === undefined ? current.fog_mode : body.fog_mode
      if (typeof fog !== 'string' || !RAIN_MODES.includes(fog)) return sendJson(res, 400, { error: `fog_mode must be one of ${RAIN_MODES.join(', ')}` })
      const eyes = body.eyes_mode === undefined ? current.eyes_mode : body.eyes_mode
      if (typeof eyes !== 'string' || !RAIN_MODES.includes(eyes)) return sendJson(res, 400, { error: `eyes_mode must be one of ${RAIN_MODES.join(', ')}` })
      const retention = intSetting(body.clip_retention_days, current.clip_retention_days, MIN_RETENTION_DAYS, MAX_RETENTION_DAYS)
      if (retention === null) return sendJson(res, 400, { error: `clip_retention_days must be an integer from ${MIN_RETENTION_DAYS} to ${MAX_RETENTION_DAYS}` })
      const guestFps = intSetting(body.guest_fps, current.guest_fps, 1, MAX_LIVE_FPS)
      if (guestFps === null) return sendJson(res, 400, { error: `guest_fps must be an integer from 1 to ${MAX_LIVE_FPS}` })
      const foliage = intSetting(body.foliage_zones, current.foliage_zones, 0, MAX_FOLIAGE_ZONES)
      if (foliage === null) return sendJson(res, 400, { error: `foliage_zones must be an integer from 0 to ${MAX_FOLIAGE_ZONES}` })
      const streakZones = intSetting(body.streak_zones, current.streak_zones, 0, MAX_STREAK_ZONES)
      if (streakZones === null) return sendJson(res, 400, { error: `streak_zones must be an integer from 0 to ${MAX_STREAK_ZONES}` })
      const streakHeight = intSetting(body.streak_height, current.streak_height, MIN_STREAK_HEIGHT, MAX_STREAK_HEIGHT)
      if (streakHeight === null) return sendJson(res, 400, { error: `streak_height must be an integer from ${MIN_STREAK_HEIGHT} to ${MAX_STREAK_HEIGHT}` })
      // « night », l'ancienne valeur, vaut « on ».
      settings.saveCameraSettings({ camera, mode, fps, light, fpsMobile, lightMobile, sensitivity, minSeconds, orientation, rain, wind, fog, eyes, retention, guestFps, foliage, streakZones, streakHeight })
      ctx.log(`Réglages de ${camera} : clips ${mode}, direct 4K à ${fps} images/s (téléphone ${fpsMobile}), léger à ${light} (téléphone ${lightMobile}), sensibilité du mouvement ${sensitivity}, un mouvement compte après ${minSeconds} s`)
      resetLiveFpsCheck()
      return sendJson(res, 200, settings.cameraSettings(camera))
    }
    // PUT /api/lan-access : { enabled?, cameras?, shutters?, lights?, ac? } (des booléens) : ce que la page invité du réseau permet (le document `lan-access`, que House API relit à chaque demande) ; une clé absente garde sa valeur. L'adresse de la page ne porte jamais la clé (LAN_KEY reste dans le .env).
    if (req.method === 'PUT' && pathname === '/api/lan-access') {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      const body = await readJsonObject(req)
      if (!body) return sendJson(res, 400, { error: 'invalid JSON' })
      const merged = mergeLanAccess(readLanAccess(db), body)
      if (!merged) return sendJson(res, 400, { error: 'invalid lan-access: booleans enabled, cameras, shutters, lights, ac' })
      try {
        writeLanAccess(db, merged, seconds(ctx))
      } catch {
        return sendJson(res, 500, { error: 'lan-access not written' })
      }
      ctx.log(`Page invité du réseau : ${merged.enabled ? 'activée' : 'coupée'} (caméras ${merged.cameras ? 'oui' : 'non'}, volets ${merged.shutters ? 'oui' : 'non'}, lampes ${merged.lights ? 'oui' : 'non'}, clim ${merged.ac ? 'oui' : 'non'})`)
      return sendJson(res, 200, { ...merged, address: config.lanPageUrl })
    }
    // POST /api/intrusion-alert/reset : remet à zéro le fond rouge d'une intrusion (le document `intrusion-alert`, relu par la WebApp et par cette page).
    if (req.method === 'POST' && pathname === '/api/intrusion-alert/reset') {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      clearIntrusionAlert(db, Math.floor(ctx.now() / 1000))
      ctx.log('Intrusion : fond rouge remis à zéro')
      return sendJson(res, 200, readIntrusionAlert(db))
    }
    // PUT /api/sunset-lights : { enabled } (un booléen) : l'interrupteur de l'allumage au coucher du soleil (sunsetLights.ts), relu à chaque tour.
    if (req.method === 'PUT' && pathname === '/api/sunset-lights') {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      const body = await readJsonObject(req)
      if (!body) return sendJson(res, 400, { error: 'invalid JSON' })
      if (typeof body.enabled !== 'boolean' || Object.keys(body).length !== 1) return sendJson(res, 400, { error: 'the body must be {"enabled": true|false}' })
      settings.saveSunsetLightsEnabled(body.enabled)
      ctx.log(`Allumage au coucher du soleil : ${body.enabled ? 'activé' : 'coupé'}`)
      return sendJson(res, 200, sunsetBody())
    }
    // PUT /api/servos : { url?, shutters?: { <volet>: { up?, down?, stop? } } } (chaque ordre : { channel?, start?, end?, speed?, hold? }) : la configuration des servos des volets salon, PC et porte, que House API relit à chaque ordre.
    if (req.method === 'PUT' && pathname === '/api/servos') {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      const body = await readJsonObject(req)
      if (!body) return sendJson(res, 400, { error: 'invalid JSON' })
      const merged = mergeServos(readServos(db), body)
      if (!merged) return sendJson(res, 400, { error: 'invalid servos: url http, channel integer 0-15, angles -90..90, speed >= 0, hold >= 0' })
      try {
        writeServos(db, merged, seconds(ctx))
      } catch {
        return sendJson(res, 500, { error: 'servos not written' })
      }
      ctx.log('Servos des volets : réglages enregistrés')
      return sendJson(res, 200, merged)
    }
    // POST /api/servos/test : { shutter, command, origin? } (`origin: true` : seulement mettre ce servo à 0°) : joue la séquence de cet ordre (réglages enregistrés) vers l'ESP32 des servos ; répond après le premier mouvement, la suite est en tâche de fond.
    if (req.method === 'POST' && pathname === '/api/servos/test') {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      const body = await readJsonObject(req)
      if (!body) return sendJson(res, 400, { error: 'invalid JSON' })
      const servos = readServos(db)
      const command = SERVO_COMMANDS.find((candidate) => candidate === body.command)
      const shutter = typeof body.shutter === 'string' ? servos.shutters[body.shutter] : undefined
      if (!command || !shutter) return sendJson(res, 400, { error: 'shutter must be a servo shutter number and command up, down or stop' })
      try {
        await testServo(servos.url, shutter[command], body.origin === true)
      } catch {
        return sendJson(res, 502, { error: 'servo controller unreachable' })
      }
      ctx.log(`Servos : ${body.origin === true ? 'origine' : 'test'} ${String(body.shutter)} ${command}`)
      return sendJson(res, 200, { ok: true })
    }
    if (req.method !== 'GET') return sendJson(res, 405, { error: 'method not allowed' })
    if (pathname.startsWith('/api/') || pathname.startsWith('/files/')) {
      if (!hasSession(sessionOf(req))) return sendJson(res, 401, { error: 'login required' })
      return service(res, pathname, searchParams, req.headers.range)
    }
    return sendStatic(res, pathname)
  }

  // Une erreur dans une requête (fichier système illisible, base occupée…) répond 500 et reste dans le journal : elle ne doit pas arrêter House Sync.
  const handlePage = (req: IncomingMessage, res: ServerResponse): Promise<void> =>
    route(req, res).catch((error: unknown) => {
      ctx.log(`Page : ${messageOf(error)}`)
      if (res.headersSent) res.destroy()
      else sendJson(res, 500, { error: 'internal error' })
    })

  return { handlePage, route }
}

/** Le serveur de la page : en HTTPS si le certificat et sa clé existent, en HTTP sinon. */
export const createPageServer = (config: Config, handler: (req: IncomingMessage, res: ServerResponse) => void): { server: Server | HttpsServer; secure: boolean } => {
  const secure = existsSync(config.tlsCert) && existsSync(config.tlsKey)
  const server = secure ? createHttpsServer({ cert: readFileSync(config.tlsCert), key: readFileSync(config.tlsKey) }, handler) : createHttpServer(handler)
  return { server, secure }
}
