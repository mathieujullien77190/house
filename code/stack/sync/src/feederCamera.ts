// La caméra du salon (`salon`, carte ESP32-S3 sans enregistreur, `camera-salon/` à la racine de la pile) : House Sync l'inscrit comme caméra (direct et dernière image par go2rtc, réglages de la page),
// puis, **seulement quand l'interrupteur « Détection d'intrusion » est activé**, mesure le changement de l'image et le range dans la table `feeder_motion`. Rien n'est enregistré : ni segments, ni clips, ni analyse de Claude.
//  - Inscription : une ligne dans `last_images` et `live_streams` à chaque tour (l'enregistreur ne connaît pas cette caméra), les flux `salon_*` sont dans `go2rtc/go2rtc.yaml`.
//  - Détection : toutes les secondes, `GET <carte>/diff` rend la part de l'image qui a changé depuis l'appel précédent. Au-dessus du seuil de la **sensibilité** de la caméra (réglage « Sensibilité du
//    mouvement » de la page, 1 à 5, 3 par défaut), un mouvement commence ; il finit après `QUIET_SECONDS` secondes calmes (sa fin est le dernier instant où l'image a bougé) et n'est gardé que s'il a duré au moins la **durée minimale** du réglage de la page (`motion_min_seconds`, 1 s par défaut, 0 : aucune). Une ligne par mouvement : début, fin, pic (part de l'image changée).
//  - Images gardées : comme les autres caméras, une photo (`GET <carte>/capture`) toutes les 5 secondes (`SNAPSHOT_SECONDS`, pas les 10 s des autres caméras) dans `snapshots/salon/` et la table `snapshots` (ménage quotidien commun).
//  - La page : `settings.motion_now` de la caméra vaut 1 quand la détection tourne et 2 quand un mouvement est en cours (la WebApp montre alors « Mouvement détecté »).
//  - Pas de mouvement compté juste après un changement de lampe (10 s) ou un ordre à un volet (40 s) : la lumière ou le volet change l'image (`disturbed`).
//  - Actif seulement si le document `motion-intrusion` (`enabled`) de `house_state` est vrai (l'interrupteur « Détection d'intrusion » de l'onglet Automatisations, que « Je pars » et le mode vacances activent : `api/src/app.ts`). Coupé : ni photo, ni mesure, pas d'appel à la carte (et l'API éteint le direct), mouvement en cours fermé.
import { mkdirSync } from 'node:fs'
import { writeFile } from 'node:fs/promises'
import type { DatabaseSync } from 'node:sqlite'
import { messageOf, seconds, type Context } from './context.ts'
import { readState } from './houseState.ts'
import { insertSnapshot } from './snapshotCodes.ts'

export const FEEDER_CAMERA = 'salon'
/** L'écart entre deux photos gardées (s) : 5 s, plus serré que les 10 s des autres caméras (demande de l'utilisateur, le salon est une pièce où l'on passe vite). */
const SNAPSHOT_SECONDS = 5
/** Après un changement de lampe (journal `hue_events`) ou un ordre à un volet (`shutter_log`), le mouvement n'est pas compté pendant ces secondes : la lumière ou le volet change l'image sans que rien ne bouge. */
const LIGHT_PAUSE_SECONDS = 10
const SHUTTER_PAUSE_SECONDS = 40
export const FEEDER_TABLE = 'feeder_motion'
/** Le flux go2rtc de la caméra (le léger : la carte n'a qu'un flux). */
const STREAM = 'salon_sub'
/** Des secondes sans mouvement avant de finir un mouvement. */
export const QUIET_SECONDS = 5
/** Un point de l'image compte comme changé au-delà de ce changement de niveau de gris (sur 255). */
export const PIXEL_THRESHOLD = 25
const REQUEST_TIMEOUT_MS = 4000
/** La part de l'image changée à partir de laquelle il y a mouvement, selon la sensibilité de la page (1 : peu sensible, 5 : très sensible). Le bruit de la carte à vide est sous 0,001. */
export const THRESHOLDS: Record<number, number> = { 1: 0.12, 2: 0.06, 3: 0.03, 4: 0.015, 5: 0.006 }
const DEFAULT_THRESHOLD = THRESHOLDS[3]

export const createFeederTable = (db: DatabaseSync): void => {
  db.exec(`CREATE TABLE IF NOT EXISTS ${FEEDER_TABLE} (id INTEGER PRIMARY KEY AUTOINCREMENT, camera TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER, peak REAL NOT NULL)`)
  // Un mouvement resté ouvert (arrêt de Sync en plein mouvement) est fermé au démarrage.
  db.exec(`UPDATE ${FEEDER_TABLE} SET ended_at = started_at WHERE ended_at IS NULL`)
}

/** Une valeur booléenne d'un document de la maison (`{"away": true}`) ; faux si absent ou illisible. */
const flagOf = (db: DatabaseSync, key: string, field: string): boolean => {
  try {
    const raw = readState(db, key)
    return raw !== null && (JSON.parse(raw) as Record<string, unknown>)[field] === true
  } catch {
    return false
  }
}

export const createFeederCamera = (ctx: Context) => {
  const { db, config } = ctx
  const base = config.feederUrl
  const upsertImage = db.prepare('INSERT INTO last_images (camera, url) VALUES (?, ?) ON CONFLICT(camera) DO UPDATE SET url = excluded.url')
  const upsertLive = db.prepare('INSERT INTO live_streams (camera, url) VALUES (?, ?) ON CONFLICT(camera) DO UPDATE SET url = excluded.url')
  // `ended_at` suit le mouvement seconde après seconde (il vaut le début à l'ouverture) : House API s'en sert pour ne réagir qu'à un mouvement qui dure (`services/motionIntrusionService.ts`).
  const open = db.prepare(`INSERT INTO ${FEEDER_TABLE} (camera, started_at, ended_at, peak) VALUES (?, ?, ?, ?)`)
  const peakUp = db.prepare(`UPDATE ${FEEDER_TABLE} SET peak = MAX(peak, ?), ended_at = ? WHERE id = ?`)
  const close = db.prepare(`UPDATE ${FEEDER_TABLE} SET ended_at = ? WHERE id = ?`)
  const drop = db.prepare(`DELETE FROM ${FEEDER_TABLE} WHERE id = ?`)
  let current: { id: number; startedAt: number; lastMotion: number } | null = null
  let warned = false
  let lastSnapshotAt = 0
  /** Ce que la page a déjà reçu (`settings.motion_now`) : une écriture seulement au changement. */
  let shown: string | null = null
  let snapshotting = false

  /** Inscrit la caméra (sans effet sans `FEEDER_URL`). */
  const register = (): void => {
    if (!base) return
    upsertImage.run(FEEDER_CAMERA, `${config.go2rtcUrl}/api/frame.jpeg?src=${STREAM}`)
    upsertLive.run(FEEDER_CAMERA, `${config.go2rtcUrl}/live?src=${STREAM}`)
  }

  /** Dit à la page si la détection tourne et si un mouvement est en cours (rangé dans `settings.motion_now`, lu par `GET /direct`). */
  const show = (running: boolean, moving: boolean): void => {
    const key = `${running}:${moving}`
    if (shown === key) return
    shown = key
    // La ligne de réglages de la caméra est créée à la première lecture de ses réglages ; sans elle, rien à mettre à jour.
    ctx.settings.saveMotionNow(FEEDER_CAMERA, running, moving)
  }

  /** Finit le mouvement en cours : sa fin est le dernier instant où l'image a bougé ; plus court que la durée minimale du réglage de la page (0 : aucune), il est effacé. */
  const finish = (): void => {
    if (!current) return
    if (current.lastMotion - current.startedAt < ctx.settings.cameraSettings(FEEDER_CAMERA).motion_min_seconds) drop.run(current.id)
    else close.run(current.lastMotion, current.id)
    current = null
  }

  /** Une photo gardée, si l'écart des images est écoulé (jamais deux à la fois ; une carte muette n'en donne pas). */
  const snapshot = async (now: number): Promise<void> => {
    if (snapshotting || now - lastSnapshotAt < SNAPSHOT_SECONDS) return
    snapshotting = true
    lastSnapshotAt = now
    try {
      const res = await ctx.fetch(`${base}/capture?k=${encodeURIComponent(config.feederToken)}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
      if (!res.ok) return
      const image = Buffer.from(await res.arrayBuffer())
      const path = `snapshots/${FEEDER_CAMERA}/${now}.jpg`
      mkdirSync(`${config.dataDir}/snapshots/${FEEDER_CAMERA}`, { recursive: true })
      await writeFile(`${config.dataDir}/${path}`, image)
      insertSnapshot(db, FEEDER_CAMERA, now, path)
    } catch {
      // Une photo ratée : la prochaine suivra.
    } finally {
      snapshotting = false
    }
  }

  /** L'interrupteur « Détection d'intrusion » est activé (document `motion-intrusion` de l'API). Coupé : la caméra reste au repos, ni photo ni mesure. */
  const watching = (): boolean => flagOf(db, 'motion-intrusion', 'enabled')

  /** Une lampe a changé ou un volet a reçu un ordre il y a peu : l'image change sans mouvement. Les tables manquent (pont ou volets absents) : rien à attendre. */
  const disturbed = (now: number): boolean => {
    const since = (sql: string, pause: number): boolean => {
      try {
        return db.prepare(sql).get(now - pause) !== undefined
      } catch {
        return false
      }
    }
    return since("SELECT 1 FROM hue_events WHERE resource = 'light' AND happened_at >= ? LIMIT 1", LIGHT_PAUSE_SECONDS) || since('SELECT 1 FROM shutter_log WHERE happened_at >= ? LIMIT 1', SHUTTER_PAUSE_SECONDS)
  }

  /** Un tour (chaque seconde). */
  const tick = async (): Promise<void> => {
    if (!base) return
    const now = seconds(ctx)
    if (!watching()) {
      finish()
      show(false, false)
      return
    }
    void snapshot(now)
    let changed: number
    try {
      const res = await ctx.fetch(`${base}/diff?px=${PIXEL_THRESHOLD}&k=${encodeURIComponent(config.feederToken)}`, { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      changed = Number(((await res.json()) as { changed?: unknown }).changed)
      if (!Number.isFinite(changed)) throw new Error('réponse illisible')
      warned = false
    } catch (error) {
      // Une carte muette n'ouvre ni ne ferme rien ; notée une fois par panne.
      if (!warned) ctx.log(`Salon : ${messageOf(error)}`)
      warned = true
      show(false, false)
      return
    }
    const threshold = THRESHOLDS[ctx.settings.cameraSettings(FEEDER_CAMERA).motion_sensitivity] ?? DEFAULT_THRESHOLD
    // La carte est interrogée même pendant la pause : sa comparaison repart de l'image d'avant, jamais d'une image plus ancienne.
    if (changed >= threshold && !disturbed(now)) {
      if (current) {
        current.lastMotion = now
        peakUp.run(changed, now, current.id)
      } else {
        const row = open.run(FEEDER_CAMERA, now, now, changed)
        current = { id: Number(row.lastInsertRowid), startedAt: now, lastMotion: now }
        ctx.log(`Salon : mouvement (${(changed * 100).toFixed(1)} % de l'image)`)
      }
    } else if (current && now - current.lastMotion >= QUIET_SECONDS) {
      finish()
    }
    show(true, current !== null)
  }

  return { register, tick }
}

export type FeederCamera = ReturnType<typeof createFeederCamera>
