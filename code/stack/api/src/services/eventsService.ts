// Les événements : les lignes de la base deviennent des réponses (le chemin du clip devient un service).
import { NO_CLAUDE_CLIPS, type ClaudeClip, type ClaudeClipsStore, type ClaudeDecision, type ClaudeKind } from '../lib/claudeClipsStore.ts'
import { NO_CLAUDE_EMPTY_CLIPS, type ClaudeEmptyClipsStore } from '../lib/claudeEmptyClips.ts'
import { NO_CLAUDE_CHECKED, type ClaudeCheckedStore } from '../lib/claudeCheckedStore.ts'
import type { ClipEmojisStore } from '../lib/clipEmojisStore.ts'
import type { ClipNotesStore } from '../lib/clipNotesStore.ts'
import type { ClipReadStore } from '../lib/clipReadStore.ts'
import type { SavedClipsStore } from '../lib/savedClipsStore.ts'
import type { EventsRepository } from '../repositories/eventsRepository.ts'
import type { EventDto, EventRow } from '../types.ts'

export const MAX_EVENTS = 200
/** Avec une fenêtre (from, to), le client peut demander jusqu'à ce nombre d'événements. */
export const MAX_WINDOW_EVENTS = 1000

export interface EventsQuery {
  lastOnly: boolean
  /** Seulement les clips sauvegardés (les plus récents d'abord). */
  savedOnly?: boolean
  /** Seulement les clips repérés par Claude pas encore jugés (les plus récents d'abord). */
  claudeOnly?: boolean
  camera?: string
  from?: number
  to?: number
  limit?: number
}

/** Ce que la réponse ajoute à chaque ligne : clips sauvegardés, notes, emoji, clips lus. */
interface Extras {
  saved: ReadonlySet<string>
  notes: Readonly<Record<string, string>>
  emojis: Readonly<Record<string, string>>
  read: ReadonlySet<string>
  claude: Readonly<Record<string, ClaudeClip>>
  /** Les clips regardés par le scan de Claude (`claude-checked`). */
  checked: ReadonlySet<string>
  /** Les clips qu'il dit vides et qui vont être supprimés (`claude-empty-clips`). */
  empty: ReadonlySet<string>
}

const toDto = (row: EventRow, { saved, notes, emojis, read, claude, checked, empty }: Extras): EventDto => ({
  id: row.id,
  camera: row.camera,
  label: row.label,
  started_at: row.started_at,
  ended_at: row.ended_at,
  clip: row.clip_path ? `/clips/${row.id}` : null,
  clip_h264: row.clip_web_path ? `/clips/${row.id}/h264` : null,
  clip_audio: row.clip_audio_path ? `/clips/${row.id}/audio` : null,
  clip_shapes: row.clip_shapes_path ? `/clips/${row.id}/shapes` : null,
  clip_started_at: row.clip_started_at,
  saved: saved.has(row.id),
  note: notes[row.id] ?? '',
  emoji: emojis[row.id] ?? '',
  read: read.has(row.id),
  claude: claude[row.id] ?? null,
  orientation: row.orientation === 'portrait' || row.orientation === 'upright' ? row.orientation : 'landscape',
  labelled: typeof row.labelled_at === 'number',
  // Regardé (ou repéré) par Claude ; un clip qu'il dit vide ne l'est pas : House Sync va le supprimer, la WebApp ne le montre jamais.
  checked: (checked.has(row.id) || claude[row.id] !== undefined) && !empty.has(row.id),
})

export const createEventsService = (events: EventsRepository, savedClips: SavedClipsStore, clipNotes: ClipNotesStore, clipEmojis: ClipEmojisStore, clipRead: ClipReadStore, claudeClips: ClaudeClipsStore = NO_CLAUDE_CLIPS, claudeEmpty: ClaudeEmptyClipsStore = NO_CLAUDE_EMPTY_CLIPS, claudeChecked: ClaudeCheckedStore = NO_CLAUDE_CHECKED) => ({
  /**
   * Le dernier de chaque caméra (lastOnly) ; sinon, avec from, to ou camera, les événements qui touchent la fenêtre
   * (au plus 1000, `limit` pour moins) ; sinon les 200 derniers.
   */
  list: (query: EventsQuery): EventDto[] => {
    const saved = savedClips.ids()
    const claude = claudeClips.all()
    const extras: Extras = { saved, notes: clipNotes.all(), emojis: clipEmojis.all(), read: clipRead.ids(), claude, checked: claudeChecked.ids(), empty: new Set(claudeEmpty.ids()) }
    const dto = (row: EventRow): EventDto => toDto(row, extras)
    if (query.savedOnly) return events.byIds([...saved]).slice(0, MAX_WINDOW_EVENTS).map(dto)
    if (query.claudeOnly) return events.byIds(claudeClips.pending()).slice(0, MAX_WINDOW_EVENTS).map(dto)
    if (query.lastOnly) return events.lastPerCamera().map(dto)
    const filtered = query.camera !== undefined || query.from !== undefined || query.to !== undefined
    if (!filtered) return events.latest(MAX_EVENTS).map(dto)
    const limit = Math.min(MAX_WINDOW_EVENTS, Math.max(1, query.limit ?? MAX_WINDOW_EVENTS))
    return events.between({ camera: query.camera, from: query.from, to: query.to }, limit).map(dto)
  },
  /** Le chemin du clip d'un événement sur le disque backup (l'original, ou la copie H.264 avec `h264`), ou null. */
  clipPath: (id: string, h264 = false): string | null => events.clipPath(id, h264),
  clipAudioPath: (id: string): string | null => events.clipAudioPath(id),
  clipShapesPath: (id: string): string | null => events.clipShapesPath(id),
  /** Sauvegarde (à garder pour toujours) ou libère le clip d'un événement ; false s'il n'a pas de clip (inconnu, ou déjà effacé). */
  setSaved: (id: string, saved: boolean): boolean => {
    if (!events.clipPath(id)) return false
    savedClips.set(id, saved)
    return true
  },
  /** Pose (ou, vide, supprime) la note du clip d'un événement ; false s'il n'a pas de clip. */
  setNote: (id: string, note: string): boolean => {
    if (!events.clipPath(id)) return false
    clipNotes.set(id, note)
    return true
  },
  /** Pose (ou, `null`, retire) l'emoji du clip d'un événement ; false s'il n'a pas de clip. */
  setEmoji: (id: string, emoji: string | null): boolean => {
    if (!events.clipPath(id)) return false
    clipEmojis.set(id, emoji)
    return true
  },
  /** Claude repère le clip d'un événement (une personne ou un animal) ; null s'il n'a pas de clip. */
  markClaude: (id: string, kind: ClaudeKind, note: string, model: string): ClaudeClip | null => (events.clipPath(id) ? claudeClips.mark(id, kind, note, model) : null),
  /**
   * Le scan dit le clip vide (il est sûr de n'y voir personne ni aucun animal) : la décision est rangée pour House Sync, qui supprime le clip et son événement
   * au tour suivant. null s'il n'a pas de clip ; false (rien de rangé) s'il est sauvegardé ou déjà repéré par Claude : il n'est jamais supprimé.
   */
  markClaudeEmpty: (id: string, model: string): boolean | null => {
    if (!events.clipPath(id)) return null
    if (savedClips.ids().has(id) || claudeClips.all()[id]) return false
    claudeEmpty.add(id, model)
    return true
  },
  /** Le scan a regardé le clip (quoi qu'il y ait vu) : la WebApp peut le montrer ; false s'il n'a pas de clip. */
  markChecked: (id: string): boolean => {
    if (!events.clipPath(id)) return false
    claudeChecked.add(id)
    return true
  },
  /** L'utilisateur juge un clip repéré : `keep` le sauvegarde aussi ; false s'il n'a pas été repéré. */
  decideClaude: (id: string, decision: ClaudeDecision): boolean => {
    if (!events.clipPath(id) || !claudeClips.decide(id, decision)) return false
    if (decision === 'keep') savedClips.set(id, true)
    return true
  },
  /** Marque le clip d'un événement lu (ou non lu), pour tous les appareils ; false s'il n'a pas de clip. */
  setRead: (id: string, read: boolean): boolean => {
    if (!events.clipPath(id)) return false
    clipRead.set(id, read)
    return true
  },
})

export type EventsService = ReturnType<typeof createEventsService>
