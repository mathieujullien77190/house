// Les événements : les lignes de la base deviennent des réponses (le chemin du clip devient un service).
import { mostImportant, NO_CLAUDE_CLIPS, type ClaudeClip, type ClaudeClipsStore, type ClaudeKind } from '../lib/claudeClipsStore.ts'
import { NO_CLAUDE_EMPTY_CLIPS, type ClaudeEmptyClipsStore } from '../lib/claudeEmptyClips.ts'
import { NO_CLAUDE_CHECKED, type ClaudeCheckedStore } from '../lib/claudeCheckedStore.ts'
import { NO_CLAUDE_SCAN_LOG, type ClaudeScanLog, type ScanReport } from '../lib/claudeScanLog.ts'
import type { ClipNamesStore } from '../lib/clipNamesStore.ts'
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
  camera?: string
  from?: number
  to?: number
  limit?: number
}

/** Ce que la réponse ajoute à chaque ligne : clips sauvegardés, notes, noms, clips lus. */
interface Extras {
  saved: ReadonlySet<string>
  notes: Readonly<Record<string, string>>
  names: Readonly<Record<string, string>>
  read: ReadonlySet<string>
  claude: Readonly<Record<string, ClaudeClip>>
  /** Les clips regardés par le scan de Claude (`claude-checked`). */
  checked: ReadonlySet<string>
  /** Les clips qu'il dit vides et qui vont être supprimés (`claude-empty-clips`). */
  empty: ReadonlySet<string>
  /** Les clips absorbés par chaque clip fusionné (`merges`) : {survivant: [absorbés]}. */
  absorbed: Readonly<Record<string, string[]>>
}

/**
 * Ce que Claude a vu dans un clip fusionné : la catégorie la plus importante parmi ses clips (le survivant et les absorbés ; sa note et son modèle sont ceux du clip gagnant),
 * regardé dès que l'un d'eux l'est (un clip dit vide, que House Sync supprime, ne compte pas). Un clip jamais fusionné : son propre état.
 */
const claudeOf = (id: string, { claude, checked, empty, absorbed }: Extras): { claude: ClaudeClip | null; checked: boolean } => {
  const members = [id, ...(absorbed[id] ?? [])]
  return {
    claude: mostImportant(members.map((member) => claude[member])),
    checked: members.some((member) => (checked.has(member) || claude[member] !== undefined) && !empty.has(member)),
  }
}

const toDto = (row: EventRow, extras: Extras): EventDto => {
  const { saved, notes, names, read } = extras
  const seen = claudeOf(row.id, extras)
  return {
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
  name: names[row.id] ?? '',
  read: read.has(row.id),
  claude: seen.claude,
  orientation: row.orientation === 'portrait' || row.orientation === 'upright' ? row.orientation : 'landscape',
  labelled: typeof row.labelled_at === 'number',
  // Regardé (ou repéré) par Claude, lui ou un clip qu'il a absorbé ; un clip qu'il dit vide ne l'est pas : House Sync va le supprimer, la WebApp ne le montre jamais.
  checked: seen.checked,
  }
}

export const createEventsService = (events: EventsRepository, savedClips: SavedClipsStore, clipNotes: ClipNotesStore, clipNames: ClipNamesStore, clipRead: ClipReadStore, claudeClips: ClaudeClipsStore = NO_CLAUDE_CLIPS, claudeEmpty: ClaudeEmptyClipsStore = NO_CLAUDE_EMPTY_CLIPS, claudeChecked: ClaudeCheckedStore = NO_CLAUDE_CHECKED, claudeScanLog: ClaudeScanLog = NO_CLAUDE_SCAN_LOG) => ({
  /**
   * Le dernier de chaque caméra (lastOnly) ; sinon, avec from, to ou camera, les événements qui touchent la fenêtre
   * (au plus 1000, `limit` pour moins) ; sinon les 200 derniers.
   */
  list: (query: EventsQuery): EventDto[] => {
    const saved = savedClips.ids()
    const claude = claudeClips.all()
    const base = { saved, notes: clipNotes.all(), names: clipNames.all(), read: clipRead.ids(), claude, checked: claudeChecked.ids(), empty: new Set(claudeEmpty.ids()) }
    const dtos = (rows: EventRow[]): EventDto[] => {
      const extras: Extras = { ...base, absorbed: events.absorbedBy(rows.map((row) => row.id)) }
      return rows.map((row) => toDto(row, extras))
    }
    if (query.savedOnly) return dtos(events.byIds([...saved]).slice(0, MAX_WINDOW_EVENTS))
    if (query.lastOnly) return dtos(events.lastPerCamera())
    const filtered = query.camera !== undefined || query.from !== undefined || query.to !== undefined
    if (!filtered) return dtos(events.latest(MAX_EVENTS))
    const limit = Math.min(MAX_WINDOW_EVENTS, Math.max(1, query.limit ?? MAX_WINDOW_EVENTS))
    return dtos(events.between({ camera: query.camera, from: query.from, to: query.to }, limit))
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
  /** L'utilisateur pose (ou, vide ou `null`, retire) le nom du clip d'un événement ; rend le nom gardé, ou null s'il n'a pas de clip. */
  setName: (id: string, name: string | null): string | null => (events.clipPath(id) ? clipNames.set(id, name) : null),
  /** Claude propose un nom : posé seulement si le clip n'en a pas ; rend le nom du clip et si le sien a été posé, ou null s'il n'a pas de clip. */
  proposeName: (id: string, name: string): { name: string; stored: boolean } | null => (events.clipPath(id) ? clipNames.propose(id, name) : null),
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
  /**
   * Le scan a regardé le clip (quoi qu'il y ait vu) : la WebApp peut le montrer ; false s'il n'a pas de clip. Avec son résultat (`report`), l'analyse entre aussi dans le journal
   * (`claude-scan-log`, que House Sync recopie dans la base) ; sans (ancien scan), le clip est marqué regardé et rien n'est journalisé.
   */
  markChecked: (id: string, report?: ScanReport): boolean => {
    if (!events.clipPath(id)) return false
    claudeChecked.add(id)
    if (report) claudeScanLog.add(id, report)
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
