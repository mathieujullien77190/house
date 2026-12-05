// Les clips : copie du clip d'un événement (et de sa copie légère, de son son) depuis l'enregistreur vers le disque backup, reprise des
// copies manquées, et ménage quotidien de tout ce qui est plus vieux que la durée de garde (clips, images, journal Hue, événements, fusions).
import { createWriteStream, mkdirSync } from 'node:fs'
import { rename, unlink } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { messageOf, seconds, type Context } from './context.ts'
import { CLIP_TIMEOUT_MS, type Recorder, type RecorderEvent } from './recorder.ts'
import { purgeHueLog } from './hueLog.ts'
import { readClaudeEmptyIds, readClaudePendingIds, readClaudeSpottedIds, readSavedIds } from './savedClips.ts'
import { purgeSnapshots } from './snapshots.ts'

export type CopiedClip = { path: string; start: number | null }

/** Ce que le ménage quotidien a retiré : vieux clips (fichiers), images, lignes du journal Hue, événements sans clip, lignes de fusions. */
export type Purged = { clips: number; snapshots: number; journal: number; events: number; merges: number }
export const NOTHING_PURGED: Purged = { clips: 0, snapshots: 0, journal: 0, events: 0, merges: 0 }

// Un clip peut ne pas être prêt au moment de la copie : on réessaie tant que l'enregistreur garde ses enregistrements.
export const CLIP_RETRY_SECONDS = 6 * 3600
// L'enregistreur écrit ses enregistrements par segments de 10 s : un clip demandé trop tôt après la fin de l'événement
// est tronqué. On attend ce délai après la fin avant de copier.
export const CLIP_SETTLE_SECONDS = 20
/** Le ménage des clips passe **une fois par jour, à heure fixe** (heure de Paris) : un clip peut donc vivre jusqu'à N jours et presque 24 h (15 j 23 h pour N = 15), c'est voulu. */
export const PURGE_AT = '04:00'
/** Le jour (Paris) du dernier ménage fait, dans app_settings : le ménage ne se refait pas le même jour, même après un redémarrage. */
export const PURGE_DONE_KEY = 'clips_purged_on'
/** Si la liste des clips sauvegardés est illisible, le ménage sauté n'est retenté qu'au bout de ce délai (pas à chaque tour). */
const PURGE_RETRY_SECONDS = 600

const parisFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

/** Le jour (AAAA-MM-JJ) et la minute de la journée (0 à 1439) à Paris pour un instant en millisecondes. */
export const parisNow = (ms: number): { day: string; minutes: number } => {
  const parts = Object.fromEntries(parisFormat.formatToParts(new Date(ms)).map((part) => [part.type, part.value]))
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minutes: Number(parts.hour) * 60 + Number(parts.minute) }
}

const PURGE_MINUTES = Number(PURGE_AT.slice(0, 2)) * 60 + Number(PURGE_AT.slice(3, 5))

/** Écrit la réponse dans un fichier : en flux (un clip 4K ne tient pas tout entier en mémoire), dans un fichier temporaire renommé à la fin
 * (une coupure ne laisse jamais un clip tronqué sous son vrai nom). */
export const saveResponse = async (res: Response, path: string): Promise<void> => {
  if (!res.body) throw new Error('réponse sans corps')
  const partial = `${path}.part`
  try {
    await pipeline(Readable.fromWeb(res.body), createWriteStream(partial))
    await rename(partial, path)
  } catch (error) {
    await unlink(partial).catch(() => undefined)
    throw error
  }
}

export const createClips = (ctx: Context, rec: Recorder) => {
  const { db, config, settings } = ctx
  const dataDir = config.dataDir
  const eventsWithoutClip = db.prepare(
    'SELECT id, camera, label, started_at, ended_at FROM events WHERE clip_path IS NULL AND ended_at IS NOT NULL AND ended_at <= ? AND started_at > ?',
  )
  const updateClip = db.prepare('UPDATE events SET clip_path = ?, clip_started_at = ? WHERE id = ?')
  const clipsWithoutWeb = db.prepare('SELECT id, camera, clip_path FROM events WHERE clip_path IS NOT NULL AND clip_web_path IS NULL AND started_at > ?')
  const updateWebClip = db.prepare('UPDATE events SET clip_web_path = ? WHERE id = ?')
  // Le son se demande quand la copie légère est là : l'enregistreur a alors tout fait (clip, son, copie légère).
  const clipsWithoutAudio = db.prepare('SELECT id, camera, clip_path FROM events WHERE clip_path IS NOT NULL AND clip_web_path IS NOT NULL AND clip_audio_path IS NULL AND started_at > ?')
  const updateAudioClip = db.prepare('UPDATE events SET clip_audio_path = ? WHERE id = ?')
  const clipsWithoutShapes = db.prepare('SELECT id, camera, clip_path FROM events WHERE clip_path IS NOT NULL AND clip_web_path IS NOT NULL AND clip_shapes_path IS NULL AND started_at > ?')
  const updateShapesClip = db.prepare('UPDATE events SET clip_shapes_path = ? WHERE id = ?')
  const expiredClips = db.prepare('SELECT id, clip_path, clip_web_path, clip_audio_path, clip_shapes_path FROM events WHERE camera = ? AND clip_path IS NOT NULL AND ended_at IS NOT NULL AND ended_at < ?')
  const clearClipPaths = db.prepare('UPDATE events SET clip_path = NULL, clip_web_path = NULL, clip_audio_path = NULL, clip_shapes_path = NULL WHERE id = ?')

  // Un événement lancé à la main ? Dit par l'enregistreur (le champ manual) ; l'événement relu dans la base n'a pas ce champ, on le demande une fois et on s'en souvient.
  const manualKnown = new Map<string, boolean>()
  const isManual = async (event: RecorderEvent): Promise<boolean> => {
    if (event.manual !== undefined) return event.manual
    const known = manualKnown.get(event.id)
    if (known !== undefined) return known
    try {
      const res = await rec.recorder(event.camera, `/api/events/${event.id}`, 5000)
      if (!res.ok) return false
      const manual = ((await res.json()) as { manual?: boolean }).manual === true
      manualKnown.set(event.id, manual)
      return manual
    } catch {
      return false
    }
  }

  // Copie le clip d'un événement dans DATA_DIR/clips/<caméra>/<id>.mp4 et renvoie ce chemin relatif et le début réel du clip.
  // Trop tôt après la fin de l'événement (segments pas tous écrits), on ne copie pas : la reprise le fera.
  const copyClip = async (event: RecorderEvent): Promise<CopiedClip | null> => {
    // L'identifiant sert de nom de fichier : rien d'autre que des caractères sûrs.
    if (!/^[\w.-]+$/.test(event.id) || !/^[\w-]+$/.test(event.camera)) return null
    // Clips désactivés pour cette caméra (réglage de la page, ou mode pluie / brouillard) : l'événement est gardé, sans vidéo. Sauf un clip enregistré à la main (on l'a voulu).
    if (!settings.keepsClip(event.camera, event.start_time, false) && !(await isManual(event))) return null
    if (event.end_time !== null && ctx.now() / 1000 - event.end_time < CLIP_SETTLE_SECONDS) return null
    // Un clip qui n'arrive pas (délai, coupure, disque) est sauté et sera retenté : il ne doit pas bloquer le tour des autres.
    try {
      const res = await rec.recorder(event.camera, `/api/events/${event.id}/clip.mp4`, CLIP_TIMEOUT_MS)
      if (!res.ok) {
        ctx.log(`Clip ${event.id} indisponible (HTTP ${res.status})`)
        return null
      }
      mkdirSync(`${dataDir}/clips/${event.camera}`, { recursive: true })
      const path = `clips/${event.camera}/${event.id}.mp4`
      await saveResponse(res, `${dataDir}/${path}`)
      const start = Number(res.headers.get('X-Clip-Start'))
      return { path, start: Number.isFinite(start) && start > 0 ? start : null }
    } catch (error) {
      ctx.log(`Clip ${event.id} non copié : ${messageOf(error)}`)
      return null
    }
  }

  // Les événements enregistrés sans clip (l'enregistreur ne l'avait pas encore fini) : on retente la copie.
  const retryMissingClips = async (): Promise<number> => {
    const now = seconds(ctx)
    let repaired = 0
    const rows = eventsWithoutClip.all(now - CLIP_SETTLE_SECONDS, now - CLIP_RETRY_SECONDS) as (Omit<RecorderEvent, 'has_clip' | 'start_time' | 'end_time' | 'manual'> & { started_at: number; ended_at: number })[]
    for (const row of rows) {
      const clip = await copyClip({ ...row, has_clip: true, start_time: row.started_at, end_time: row.ended_at })
      if (!clip) continue
      updateClip.run(clip.path, clip.start, row.id)
      repaired += 1
    }
    return repaired
  }

  // La copie légère (H.264 720p) des clips copiés : l'enregistreur la fabrique après le clip, on la récupère dès qu'elle existe
  // (et tant qu'il garde le clip). Les clips plus anciens n'en ont pas (voir sync/CLAUDE.md).
  const syncWebClips = async (): Promise<number> => {
    const now = seconds(ctx)
    let copied = 0
    for (const row of clipsWithoutWeb.all(now - CLIP_RETRY_SECONDS) as { id: string; camera: string; clip_path: string }[]) {
      if (!/^[\w.-]+$/.test(row.id) || !/^[\w-]+$/.test(row.camera)) continue
      try {
        const res = await rec.recorder(row.camera, `/api/events/${row.id}/clip.h264.mp4`, CLIP_TIMEOUT_MS)
        if (!res.ok) continue
        const path = row.clip_path.replace(/\.mp4$/, '.h264.mp4')
        await saveResponse(res, `${dataDir}/${path}`)
        updateWebClip.run(path, row.id)
        copied += 1
      } catch (error) {
        ctx.log(`Copie légère ${row.id} non copiée : ${messageOf(error)}`)
      }
    }
    return copied
  }

  // Le son des clips (<id>.aac, à part de la vidéo) : l'enregistreur le fabrique avec le clip pour ses caméras à son (AUDIO_CAMERAS). On le récupère
  // une fois la copie légère faite. Un clip sans son (caméra sans micro, clip d'avant) répond 404 : on ne le redemande plus jusqu'au prochain démarrage.
  const noAudio = new Set<string>()
  const syncAudioClips = async (): Promise<number> => {
    const now = seconds(ctx)
    let copied = 0
    for (const row of clipsWithoutAudio.all(now - CLIP_RETRY_SECONDS) as { id: string; camera: string; clip_path: string }[]) {
      if (noAudio.has(row.id) || !/^[\w.-]+$/.test(row.id) || !/^[\w-]+$/.test(row.camera)) continue
      try {
        const res = await rec.recorder(row.camera, `/api/events/${row.id}/clip.aac`, CLIP_TIMEOUT_MS)
        if (res.status === 404) {
          noAudio.add(row.id)
          void res.body?.cancel().catch(() => undefined)
          continue
        }
        if (!res.ok) continue
        const path = row.clip_path.replace(/\.mp4$/, '.aac')
        await saveResponse(res, `${dataDir}/${path}`)
        updateAudioClip.run(path, row.id)
        copied += 1
      } catch (error) {
        ctx.log(`Son ${row.id} non copié : ${messageOf(error)}`)
      }
    }
    return copied
  }

  // Les contours du mouvement d'un clip (<id>.shapes.json, à part de la vidéo) : l'enregistreur les fabrique avec le clip. Un clip sans contours (fait avant leur ajout, ou
  // manuel) répond 404 : on ne le redemande plus jusqu'au prochain démarrage.
  const noShapes = new Set<string>()
  const syncShapesClips = async (): Promise<number> => {
    const now = seconds(ctx)
    let copied = 0
    for (const row of clipsWithoutShapes.all(now - CLIP_RETRY_SECONDS) as { id: string; camera: string; clip_path: string }[]) {
      if (noShapes.has(row.id) || !/^[\w.-]+$/.test(row.id) || !/^[\w-]+$/.test(row.camera)) continue
      try {
        const res = await rec.recorder(row.camera, `/api/events/${row.id}/shapes.json`, CLIP_TIMEOUT_MS)
        if (res.status === 404) {
          noShapes.add(row.id)
          void res.body?.cancel().catch(() => undefined)
          continue
        }
        if (!res.ok) continue
        const path = row.clip_path.replace(/\.mp4$/, '.shapes.json')
        await saveResponse(res, `${dataDir}/${path}`)
        updateShapesClip.run(path, row.id)
        copied += 1
      } catch (error) {
        ctx.log(`Contours ${row.id} non copiés : ${messageOf(error)}`)
      }
    }
    return copied
  }

  // ---- La durée de garde ----
  // Une durée de garde par caméra (réglage de la caméra), un seul ménage par jour. Il efface, au-delà de la durée de la caméra :
  // les clips non sauvegardés (ceux que la WebApp a marqués « sauvegardé », liste écrite par l'API, ne le sont jamais) ; les images ; les lignes du journal Hue ;
  // les événements dont le clip n'est pas gardé (un événement au clip sauvegardé garde son clip_path et reste) ; les lignes de fusions.
  // Rien n'est effacé, de rien, si la liste des clips sauvegardés n'est pas lisible.
  let lastPurgeAt = 0
  const purgedOn = db.prepare('SELECT value FROM app_settings WHERE key = ?')
  const markPurged = db.prepare('INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  const oldEvents = db.prepare('DELETE FROM events WHERE camera = ? AND started_at < ? AND clip_path IS NULL')
  const camerasToPurge = db.prepare('SELECT camera FROM events UNION SELECT camera FROM snapshots')
  const oldMerges = db.prepare('DELETE FROM merges WHERE merged_at < ?')
  const purgeOldClips = async (): Promise<Purged> => {
    const now = seconds(ctx)
    // Une fois par jour, à `PURGE_AT` (heure de Paris) ou dès que possible après : pas avant l'heure, pas deux fois le même jour.
    const { day, minutes } = parisNow(ctx.now())
    if (minutes < PURGE_MINUTES) return NOTHING_PURGED
    if ((purgedOn.get(PURGE_DONE_KEY) as { value: string } | undefined)?.value === day) return NOTHING_PURGED
    if (now - lastPurgeAt < PURGE_RETRY_SECONDS) return NOTHING_PURGED
    lastPurgeAt = now
    const savedIds = readSavedIds(db)
    // Les clips repérés par Claude (sans ancien « jeter ») sont à l'abri, comme les sauvegardés.
    const claudePending = readClaudePendingIds(db)
    if (!savedIds || !claudePending) {
      ctx.log('Ménage des clips sauté : la liste des clips sauvegardés ou repérés par Claude est illisible')
      return NOTHING_PURGED
    }
    const saved = new Set([...savedIds, ...claudePending])
    // Chaque caméra a sa durée de garde (réglage de la caméra) : ses clips, ses images et ses événements sans clip ; le journal des lampes et les fusions suivent la plus longue.
    let purged = 0
    let snapshots = 0
    let events = 0
    let longest = 0
    for (const { camera } of camerasToPurge.all() as { camera: string }[]) {
      const days = settings.cameraSettings(camera).clip_retention_days
      longest = Math.max(longest, days)
      const limit = now - days * 86400
      for (const row of expiredClips.all(camera, limit) as { id: string; clip_path: string; clip_web_path: string | null; clip_audio_path: string | null; clip_shapes_path: string | null }[]) {
        if (saved.has(row.id)) continue
        let failed = false
        for (const path of [row.clip_path, row.clip_web_path, row.clip_audio_path, row.clip_shapes_path]) {
          if (!path || !/^clips\/[\w-]+\/[\w.-]+\.(mp4|aac|json)$/.test(path)) continue
          await unlink(`${dataDir}/${path}`).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') failed = true
          })
        }
        // Un fichier qui ne s'efface pas garde sa ligne : le prochain ménage réessaiera.
        if (failed) continue
        clearClipPaths.run(row.id)
        purged += 1
      }
      // Après les clips : un événement dont le clip vient d'être effacé (clip_path NULL) part avec eux, un clip sauvegardé garde le sien.
      snapshots += await purgeSnapshots(ctx, limit, camera)
      events += Number(oldEvents.run(camera, limit).changes)
    }
    const commonLimit = now - (longest || settings.clipRetentionDays()) * 86400
    const result: Purged = {
      clips: purged,
      snapshots,
      journal: purgeHueLog(db, commonLimit),
      events,
      merges: Number(oldMerges.run(commonLimit).changes),
    }
    markPurged.run(PURGE_DONE_KEY, day)
    return result
  }

  // ---- Les clips vides ----
  // Le scan de Claude (`remote/scan/`) est sûr de ne rien voir dans un clip : House API range sa décision (document `claude-empty-clips`, seulement si
  // l'interrupteur « Supprimer les clips vides » est activé) et House Sync, seul à écrire le disque backup, supprime au tour suivant le clip (original, copie
  // légère, son, contours) et son événement (la frise ne le montre plus). Jamais : un clip sauvegardé (dont ceux enregistrés à la main), repéré par Claude
  // (personne, animal) ou encore en cours ; toutes les étiquettes (orange, yeux violets, pluie bleue, feuillage vert). Une liste illisible : rien n'est supprimé.
  const emptyCandidates = db.prepare(
    'SELECT id, camera, ended_at, clip_path, clip_web_path, clip_audio_path, clip_shapes_path FROM events WHERE id IN (SELECT value FROM json_each(?))',
  )
  const deleteEvent = db.prepare('DELETE FROM events WHERE id = ?')
  // Les clips absorbés par celui-ci (fusion) : si l'un d'eux est repéré par Claude, le survivant ne part pas avec eux.
  const absorbedBy = db.prepare('SELECT absorbed_id FROM merges WHERE kept_id = ?')
  let emptyUnreadable = false
  const purgeEmptyClips = async (): Promise<number> => {
    const emptyIds = readClaudeEmptyIds(db)
    // Seulement les clips signalés vides qui sont encore dans la base (les autres sont déjà partis).
    const rows = emptyIds?.size
      ? (emptyCandidates.all(JSON.stringify([...emptyIds])) as {
          id: string
          camera: string
          ended_at: number | null
          clip_path: string | null
          clip_web_path: string | null
          clip_audio_path: string | null
          clip_shapes_path: string | null
        }[])
      : []
    if (emptyIds && rows.length === 0) return 0
    const saved = readSavedIds(db)
    const spotted = readClaudeSpottedIds(db)
    if (!emptyIds || !saved || !spotted) {
      // Une ligne dans le journal, pas une à chaque tour.
      if (!emptyUnreadable) ctx.log('Clips vides non supprimés : la liste des clips vides, sauvegardés ou repérés par Claude est illisible')
      emptyUnreadable = true
      return 0
    }
    emptyUnreadable = false
    let removed = 0
    for (const row of rows) {
      // Toute couleur (orange, violet, bleu, vert) : le scan les regarde toutes depuis le 1er déc 2026 ; jamais un clip sauvegardé, repéré ou en cours.
      if (saved.has(row.id) || spotted.has(row.id) || row.ended_at === null) continue
      if ((absorbedBy.all(row.id) as { absorbed_id: string }[]).some((member) => spotted.has(member.absorbed_id))) continue
      let failed = false
      for (const path of [row.clip_path, row.clip_web_path, row.clip_audio_path, row.clip_shapes_path]) {
        if (!path || !/^clips\/[\w-]+\/[\w.-]+\.(mp4|aac|json)$/.test(path)) continue
        await unlink(`${dataDir}/${path}`).catch((error: NodeJS.ErrnoException) => {
          if (error.code !== 'ENOENT') failed = true
        })
      }
      // Un fichier qui ne s'efface pas garde la ligne : le tour suivant réessaie.
      if (failed) {
        ctx.log(`Clip vide ${row.id} (${row.camera}) : un fichier ne s'efface pas, nouvel essai au prochain tour`)
        continue
      }
      deleteEvent.run(row.id)
      ctx.log(`Clip vide supprimé (Claude n'y voit rien) : ${row.id} (${row.camera})`)
      removed += 1
    }
    return removed
  }

  return { copyClip, retryMissingClips, syncWebClips, syncAudioClips, syncShapesClips, purgeOldClips, purgeEmptyClips }
}

export type Clips = ReturnType<typeof createClips>
