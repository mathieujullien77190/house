// Le rattrapage de la fusion pour les anciens clips (plus vieux que la rétention de l'enregistreur : ses segments n'existent plus). À lancer à la main,
// jamais automatiquement (`retro-merge.ts`, `../CLAUDE.md` § 4 bis). Les clips qui se recouvrent sont fusionnés d'après leurs fichiers clip, par les mêmes règles
// que la fusion normale (`findMergeGroups` de merge.ts) : même caméra, chaîne de 10 min au plus, pas de groupe qui contient un clip sauvegardé ou violet (yeux).
// Aucun fichier n'est supprimé : les originaux (le survivant d'avant compris) sont déplacés dans `manual/merged-originals/<date>/<caméra>/` du dossier de sauvegarde.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { DatabaseSync } from 'node:sqlite'
import type { MotionRecord } from './events.ts'
import { findMergeGroups, MAX_MERGED_SECONDS, type ClipMargins } from './merge.ts'

export interface RetroOptions {
  /** Le dossier de sauvegarde (`data/backup`) : `clips/<caméra>/<id>.mp4`, `manual/`. */
  dir: string
  /** Seulement les clips commencés avant cet instant (secondes depuis 1970). */
  before: number
  /** Seulement cette caméra (vide : toutes). */
  camera: string
  /** Liste les groupes et ce qui serait fait, sans rien écrire ni déplacer. */
  dryRun: boolean
  margins: ClipMargins
  delaySeconds: number
  maxSeconds: number
}

export const DEFAULT_RETRO: Omit<RetroOptions, 'dir' | 'before'> = {
  camera: '',
  dryRun: false,
  margins: { preSeconds: 5, postSeconds: 5, segmentSeconds: 10 },
  delaySeconds: 1800,
  maxSeconds: MAX_MERGED_SECONDS,
}

/** Ce que le rattrapage demande à l'extérieur (ffmpeg et l'horloge), pour l'essayer sans eux. */
export interface RetroDeps {
  /** Met bout à bout des fichiers sans transcodage : chacun à partir de `inpoint` secondes. */
  concat: (inputs: { path: string; inpoint: number }[], output: string) => Promise<void>
  /** La copie légère H.264 d'un clip. */
  webCopy: (input: string, output: string) => Promise<void>
  /** La durée d'un fichier (secondes). */
  duration: (path: string) => Promise<number>
  /** Secondes depuis 1970. */
  now: () => number
  log: (message: string) => void
}

interface Row {
  id: string
  camera: string
  label: string
  started_at: number
  ended_at: number
  clip_path: string
  clip_started_at: number
  clip_web_path: string | null
  clip_audio_path: string | null
  clip_shapes_path: string | null
}

export interface RetroReport {
  groups: number
  absorbed: number
  failed: number
}

const day = (seconds: number): string => new Date(seconds * 1000).toISOString().slice(0, 10).replaceAll('-', '')

/** Les clips sauvegardés (document `saved-clips`) ; null si illisible : on ne fusionne alors rien. */
const savedIds = (db: DatabaseSync): Set<string> | null => {
  try {
    const row = db.prepare("SELECT value FROM house_state WHERE key = 'saved-clips'").get() as { value: string } | undefined
    if (!row) return new Set()
    const parsed = JSON.parse(row.value) as { ids?: unknown }
    return Array.isArray(parsed.ids) ? new Set(parsed.ids.filter((id): id is string => typeof id === 'string')) : null
  } catch {
    return null
  }
}

interface ShapeFile {
  type?: string
  frames: [number, unknown, unknown?][]
}

export const retroMerge = async (db: DatabaseSync, options: RetroOptions, deps: RetroDeps): Promise<RetroReport> => {
  const { dir } = options
  const { log } = deps
  const report: RetroReport = { groups: 0, absorbed: 0, failed: 0 }
  const saved = savedIds(db)
  if (!saved) {
    log('Liste des clips sauvegardés illisible : rien n’est fusionné')
    return report
  }
  const rows = (
    db
      .prepare(
        `SELECT id, camera, label, started_at, ended_at, clip_path, clip_started_at, clip_web_path, clip_audio_path, clip_shapes_path FROM events
         WHERE clip_path IS NOT NULL AND ended_at IS NOT NULL AND clip_started_at IS NOT NULL AND started_at < ? AND (? = '' OR camera = ?) ORDER BY started_at`,
      )
      .all(options.before, options.camera, options.camera) as unknown as Row[]
  ).filter((row) => /^[\w.-]+$/.test(row.id) && /^[\w-]+$/.test(row.camera) && existsSync(`${dir}/${row.clip_path}`))
  const byId = new Map(rows.map((row) => [row.id, row]))
  const records: MotionRecord[] = rows.map((row) => ({
    id: row.id,
    camera: row.camera,
    label: row.label === 'eyes' ? 'eyes' : 'motion',
    start_time: row.started_at,
    end_time: row.ended_at,
    has_clip: true,
    clip_start: row.clip_started_at,
  }))
  const groups = findMergeGroups(records, deps.now(), options.margins, options.delaySeconds, { saved, gone: new Set() }, options.maxSeconds)
  const insertMerge = db.prepare('INSERT OR IGNORE INTO merges (absorbed_id, kept_id, camera, absorbed_started_at, absorbed_ended_at, merged_at) VALUES (?, ?, ?, ?, ?, ?)')
  const updateSurvivor = db.prepare('UPDATE events SET ended_at = ?, clip_web_path = ?, clip_audio_path = ?, clip_shapes_path = ?, label = ? WHERE id = ?')
  const deleteEvent = db.prepare('DELETE FROM events WHERE id = ?')

  for (const group of groups) {
    const members = group.map((id) => byId.get(id) as Row)
    const [first, ...others] = members
    const end = Math.max(...members.map((row) => row.ended_at))
    report.groups += 1
    log(`${first.camera} : ${members.length} clips fusionnés en ${first.id} (de ${new Date(first.started_at * 1000).toISOString()} à ${new Date(end * 1000).toISOString()}) : ${group.join(', ')}`)
    if (options.dryRun) continue
    const moved = `${dir}/manual/merged-originals/${day(deps.now())}/${first.camera}`
    const stem = `${dir}/clips/${first.camera}/${first.id}`
    const temp = `${stem}.retro`
    const files = { video: `${stem}.mp4`, web: `${stem}.h264.mp4`, audio: `${stem}.aac`, shapes: `${stem}.shapes.json` }
    const made: string[] = []
    try {
      // Le temps (secondes depuis 1970) où le clip assemblé finit déjà ; chaque clip suivant ne donne que ce qui dépasse (pas d'image en double).
      const durations = await Promise.all(members.map((row) => deps.duration(`${dir}/${row.clip_path}`)))
      const cuts: { row: Row; inpoint: number; offset: number }[] = []
      let covered = first.clip_started_at
      members.forEach((row, index) => {
        const inpoint = Math.max(0, covered - row.clip_started_at)
        if (index === 0 || inpoint < durations[index]) cuts.push({ row, inpoint, offset: row.clip_started_at - first.clip_started_at })
        covered = Math.max(covered, row.clip_started_at + durations[index])
      })
      await deps.concat(cuts.map(({ row, inpoint }) => ({ path: `${dir}/${row.clip_path}`, inpoint })), `${temp}.mp4`)
      made.push(`${temp}.mp4`)
      await deps.webCopy(`${temp}.mp4`, `${temp}.h264.mp4`)
      made.push(`${temp}.h264.mp4`)
      // Le son : seulement si tous les clips en ont (sinon il ne serait plus calé sur l'image).
      const audible = cuts.every(({ row }) => row.clip_audio_path !== null && existsSync(`${dir}/${row.clip_audio_path}`))
      if (audible) {
        await deps.concat(cuts.map(({ row, inpoint }) => ({ path: `${dir}/${row.clip_audio_path}`, inpoint })), `${temp}.aac`)
        made.push(`${temp}.aac`)
      }
      // Les contours : les images de chaque clip décalées de son début, sans celles du passage déjà couvert.
      const shaped = cuts.filter(({ row }) => row.clip_shapes_path !== null && existsSync(`${dir}/${row.clip_shapes_path}`))
      if (shaped.length > 0) {
        const base = JSON.parse(readFileSync(`${dir}/${shaped[0].row.clip_shapes_path}`, 'utf8')) as ShapeFile
        const frames: ShapeFile['frames'] = []
        for (const { row, inpoint, offset } of shaped) {
          const file = row === shaped[0].row ? base : (JSON.parse(readFileSync(`${dir}/${row.clip_shapes_path}`, 'utf8')) as ShapeFile)
          for (const [time, shapes, types] of file.frames) if (time >= inpoint) frames.push(types === undefined ? [time + offset, shapes] : [time + offset, shapes, types])
        }
        writeFileSync(`${temp}.shapes.json`, JSON.stringify({ ...base, frames }))
        made.push(`${temp}.shapes.json`)
      }
      // Les originaux sont déplacés, jamais supprimés ; les nouveaux fichiers prennent leur place.
      mkdirSync(moved, { recursive: true })
      for (const row of members) {
        for (const path of [row.clip_path, row.clip_web_path, row.clip_audio_path, row.clip_shapes_path]) {
          if (path === null || !existsSync(`${dir}/${path}`)) continue
          renameSync(`${dir}/${path}`, `${moved}/${path.split('/').at(-1)}`)
        }
      }
      renameSync(`${temp}.mp4`, files.video)
      renameSync(`${temp}.h264.mp4`, files.web)
      if (audible) renameSync(`${temp}.aac`, files.audio)
      if (shaped.length > 0) renameSync(`${temp}.shapes.json`, files.shapes)
      db.exec('BEGIN')
      try {
        updateSurvivor.run(end, `clips/${first.camera}/${first.id}.h264.mp4`, audible ? `clips/${first.camera}/${first.id}.aac` : null, shaped.length > 0 ? `clips/${first.camera}/${first.id}.shapes.json` : null, members.some((row) => row.label === 'eyes') ? 'eyes' : first.label, first.id)
        for (const other of others) {
          insertMerge.run(other.id, first.id, other.camera, other.started_at, other.ended_at, Math.floor(deps.now()))
          deleteEvent.run(other.id)
        }
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      report.absorbed += others.length
      log(`  fait : originaux déplacés dans ${moved}`)
    } catch (error) {
      report.failed += 1
      for (const path of made) rmSync(path, { force: true })
      log(`  raté, groupe laissé tel quel (ou à rétablir depuis ${moved} si des originaux y sont) : ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  return report
}
