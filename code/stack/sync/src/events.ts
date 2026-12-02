// Les événements de l'enregistreur : les terminés qui ont un clip, ceux en cours, les fusions de clips et les étiquettes calculées après coup (pluie, feuillage).
import { unlink } from 'node:fs/promises'
import { seconds, type Context } from './context.ts'
import type { Clips } from './clips.ts'
import type { Recorder, RecorderEvent } from './recorder.ts'
import { readClaudeEmptyIds, readSavedIds } from './savedClips.ts'

const EVENTS_PER_POLL = 50
// Un événement long peut se terminer après des événements plus récents : on relit une heure en arrière.
const LOOK_BACK_SECONDS = 3600
// Les événements terminés qui ont un clip depuis un instant, par pages du plus récent au plus ancien :
// après une coupure, il peut y en avoir plus qu'une page, et aucun ne doit sauter.
const MAX_PAGES = 20
const LABEL_LOOK_BACK_SECONDS = 6 * 3600
const MERGE_LOOK_BACK_SECONDS = 6 * 3600
// L'enregistreur garde ses événements 6 h : inutile de lui parler de clips plus anciens.
const GUARD_LOOK_BACK_SECONDS = 8 * 3600
const GUARD_TIMEOUT_MS = 15_000

export const createEvents = (ctx: Context, rec: Recorder, clips: Clips) => {
  const { db, config } = ctx
  const findEvent = db.prepare('SELECT ended_at FROM events WHERE id = ?')
  const clearShapesClip = db.prepare('UPDATE events SET clip_shapes_path = NULL WHERE id = ?')
  // Un événement en cours est inséré sans fin ni clip ; une fois terminé, la même ligne reçoit sa fin et son clip.
  // `labelled_at` : l'instant où l'enregistreur a calculé l'étiquette (null tant qu'il ne l'a pas fait) ; une fois posé, il n'est jamais effacé.
  const upsertEvent = db.prepare(
    'INSERT INTO events (id, camera, label, started_at, ended_at, clip_path, clip_started_at, labelled_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT(id) DO UPDATE SET label = excluded.label, ended_at = excluded.ended_at, clip_path = excluded.clip_path, clip_started_at = excluded.clip_started_at, ' +
      'labelled_at = COALESCE(events.labelled_at, excluded.labelled_at)',
  )
  const labelledAt = (event: RecorderEvent): number | null => (event.labelled_at === undefined ? null : Math.floor(event.labelled_at))
  // Le journal des fusions : un événement absorbé par un autre (ses clips se recouvraient) est noté ici avant d'être retiré de events.
  // L'API en tire la catégorie du survivant (la plus importante de ses membres).
  const insertMerge = db.prepare('INSERT OR IGNORE INTO merges (absorbed_id, kept_id, camera, absorbed_started_at, absorbed_ended_at, merged_at) VALUES (?, ?, ?, ?, ?, ?)')
  const clearClipFiles = db.prepare('UPDATE events SET clip_web_path = NULL, clip_audio_path = NULL, clip_shapes_path = NULL WHERE id = ?')
  const openEvents = db.prepare('SELECT id, camera FROM events WHERE ended_at IS NULL')
  const deleteEvent = db.prepare('DELETE FROM events WHERE id = ?')
  const lastStarts = db.prepare('SELECT camera, MAX(started_at) AS t FROM events GROUP BY camera')

  const fetchEventsSince = async (base: string, after: number): Promise<RecorderEvent[]> => {
    const all: RecorderEvent[] = []
    let before = ''
    for (let page = 0; page < MAX_PAGES; page += 1) {
      const res = await rec.recorderAt(base, `/api/events?after=${after}${before}&has_clip=1&in_progress=0&limit=${EVENTS_PER_POLL}`)
      if (!res.ok) throw new Error(`events : HTTP ${res.status}`)
      const events = (await res.json()) as RecorderEvent[]
      all.push(...events)
      if (events.length < EVENTS_PER_POLL) break
      before = `&before=${events[events.length - 1].start_time}`
      if (page === MAX_PAGES - 1) ctx.log(`Plus de ${MAX_PAGES * EVENTS_PER_POLL} événements à rattraper : les plus anciens attendront`)
    }
    return all
  }

  // Les événements terminés qui ont un clip, du plus ancien au plus récent, en ignorant ceux déjà complets ;
  // un événement connu « en cours » est complété (fin et clip) quand l'enregistreur le donne terminé.
  const syncEvents = async (base: string, cameras: string[]): Promise<number> => {
    // Le dernier événement connu de CET enregistreur : un enregistreur arrêté un moment rattrape ses événements.
    const starts = lastStarts.all() as { camera: string; t: number }[]
    const latest = Math.max(0, ...starts.filter((row) => cameras.includes(row.camera)).map((row) => row.t))
    const after = Math.max(0, latest - LOOK_BACK_SECONDS)
    const events = (await fetchEventsSince(base, after)).reverse()
    // Un clip vide supprimé (`purgeEmptyClips`) reste chez l'enregistreur jusqu'à sa propre garde (6 h) : il n'est jamais recopié.
    const removedEmpty = readClaudeEmptyIds(db) ?? new Set<string>()
    let copied = 0
    for (const event of events) {
      const known = findEvent.get(event.id) as { ended_at: number | null } | undefined
      if (known && known.ended_at !== null) continue
      if (!known && removedEmpty.has(event.id)) continue
      const clip = await clips.copyClip(event)
      upsertEvent.run(
        event.id,
        event.camera,
        event.label,
        Math.floor(event.start_time),
        event.end_time === null ? null : Math.floor(event.end_time),
        clip?.path ?? null,
        clip?.start ?? null,
        labelledAt(event),
      )
      copied += 1
    }
    return copied
  }

  // Les événements en cours chez l'enregistreur (quelqu'un est encore dans le champ) : une ligne sans fin ni clip, pour que
  // la frise les montre tout de suite. Une ligne en cours que l'enregistreur ne connaît plus est terminée ou effacée.
  const syncOngoingEvents = async (base: string, cameras: string[]): Promise<number> => {
    const res = await rec.recorderAt(base, `/api/events?in_progress=1&limit=${EVENTS_PER_POLL}`)
    if (!res.ok) throw new Error(`events in progress : HTTP ${res.status}`)
    const ongoing = (await res.json()) as RecorderEvent[]
    const ongoingIds = new Set(ongoing.map((event) => event.id))
    for (const event of ongoing) {
      if (findEvent.get(event.id)) continue
      upsertEvent.run(event.id, event.camera, event.label, Math.floor(event.start_time), null, null, null, null)
    }
    for (const row of openEvents.all() as { id: string; camera: string }[]) {
      if (!cameras.includes(row.camera) || ongoingIds.has(row.id)) continue
      const detail = await rec.recorderAt(base, `/api/events/${row.id}`)
      if (detail.status === 404) {
        deleteEvent.run(row.id)
        continue
      }
      if (!detail.ok) continue
      const event = (await detail.json()) as RecorderEvent
      if (event.end_time === null) continue
      const clip = event.has_clip ? await clips.copyClip(event) : null
      upsertEvent.run(event.id, event.camera, event.label, Math.floor(event.start_time), Math.floor(event.end_time), clip?.path ?? null, clip?.start ?? null, labelledAt(event))
    }
    return ongoing.length
  }

  // Ce que l'enregistreur doit savoir pour ne pas fusionner ce qui doit rester tel quel : les clips sauvegardés (jamais fusionnés) et ceux supprimés parce que Claude
  // n'y voyait rien (ils n'existent plus). Une liste illisible n'est pas envoyée : l'enregistreur, sans nouvelles depuis 5 min, ne fusionne plus rien.
  const sendMergeGuard = async (base: string): Promise<void> => {
    const saved = readSavedIds(db)
    const gone = readClaudeEmptyIds(db)
    if (!saved || !gone) return
    const since = seconds(ctx) - GUARD_LOOK_BACK_SECONDS
    const recent = (ids: Set<string>): string[] => [...ids].filter((id) => Number.parseFloat(id) >= since)
    await ctx
      .fetch(`${base}/api/merge-guard`, { method: 'PUT', body: JSON.stringify({ saved: recent(saved), gone: recent(gone) }), signal: AbortSignal.timeout(GUARD_TIMEOUT_MS) })
      .catch(() => null)
  }

  // Les événements fusionnés par l'enregistreur (des clips qui se recouvraient, réunis en un seul 30 min après la fin du dernier) : l'absorbé disparaît de la base et du
  // disque (noté dans `merges`), le survivant reçoit sa nouvelle fin, son nouveau clip et ses nouvelles copies. Jamais de perte : un absorbé n'est retiré que si le
  // survivant est dans la base (supprimé « vide » par Claude, il n'y est plus : les absorbés restent alors tels quels) et que ni l'un ni l'autre n'est sauvegardé.
  const syncMerges = async (base: string, cameras: string[]): Promise<number> => {
    await sendMergeGuard(base)
    const res = await rec.recorderAt(base, `/api/events?merged_after=${seconds(ctx) - MERGE_LOOK_BACK_SECONDS}&limit=10000`)
    if (!res.ok) throw new Error(`events fusionnés : HTTP ${res.status}`)
    const saved = readSavedIds(db)
    let changed = 0
    for (const event of (await res.json()) as RecorderEvent[]) {
      if (!cameras.includes(event.camera) || !/^[\w.-]+$/.test(event.id)) continue
      const known = findEvent.get(event.id) as { ended_at: number | null } | undefined
      if (event.merged_into !== undefined) {
        if (!known || !saved || saved.has(event.id) || saved.has(event.merged_into) || !findEvent.get(event.merged_into)) continue
        insertMerge.run(event.id, event.merged_into, event.camera, Math.floor(event.start_time), event.end_time === null ? null : Math.floor(event.end_time), Math.floor(event.merged_at ?? ctx.now() / 1000))
        deleteEvent.run(event.id)
        for (const suffix of ['.mp4', '.h264.mp4', '.aac', '.shapes.json']) await unlink(`${config.dataDir}/clips/${event.camera}/${event.id}${suffix}`).catch(() => undefined)
        changed += 1
        continue
      }
      if (!known || !event.has_clip || event.end_time === null || (known.ended_at !== null && known.ended_at >= Math.floor(event.end_time))) continue
      const clip = await clips.copyClip(event)
      if (!clip) continue
      upsertEvent.run(event.id, event.camera, event.label, Math.floor(event.start_time), Math.floor(event.end_time), clip.path, clip.start, labelledAt(event))
      clearClipFiles.run(event.id)
      changed += 1
    }
    return changed
  }

  // L'enregistreur calcule l'étiquette de chaque mouvement (pluie, feuillage) 1 min environ après sa fin (LABEL_DELAY_SECONDS), souvent après que
  // House Sync a copié l'événement : les étiquettes calculées récemment sont recopiées sur les événements connus, avec l'instant du calcul
  // (`labelled_at`, que le scan par Claude attend pour ne jamais regarder un clip encore orange qui deviendra bleu ou vert).
  const updateLabel = db.prepare('UPDATE events SET label = ? WHERE id = ? AND label IS NOT ?')
  const markLabelled = db.prepare('UPDATE events SET labelled_at = ? WHERE id = ? AND labelled_at IS NULL')
  const syncLabels = async (base: string, cameras: string[]): Promise<number> => {
    const res = await rec.recorderAt(base, `/api/events?labelled_after=${seconds(ctx) - LABEL_LOOK_BACK_SECONDS}&limit=10000`)
    if (!res.ok) throw new Error(`étiquettes : HTTP ${res.status}`)
    let changed = 0
    for (const event of (await res.json()) as RecorderEvent[]) {
      if (!cameras.includes(event.camera) || !/^[\w.-]+$/.test(event.id)) continue
      // L'étiquette d'abord, l'instant du calcul ensuite : `labelled_at` posé veut dire que `label` est le bon.
      const changedLabel = Number(updateLabel.run(event.label, event.id, event.label).changes) > 0
      if (event.labelled_at !== undefined) markLabelled.run(Math.floor(event.labelled_at), event.id)
      // L'étiquette a changé : le fichier des contours de l'enregistreur porte maintenant le type des zones, on le recopie.
      if (changedLabel) {
        clearShapesClip.run(event.id)
        changed += 1
      }
    }
    return changed
  }

  return { syncEvents, syncOngoingEvents, syncMerges, syncLabels }
}
