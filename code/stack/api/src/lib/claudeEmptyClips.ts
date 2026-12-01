// Les clips où le scan du mini PC (`remote/scan/`) est sûr de ne rien voir : le document `claude-empty-clips` de `house_state`, `{clips: {<id>: {at, model}}}`.
// L'API ne supprime rien : elle range la décision, que House Sync (seul à écrire le disque backup et les événements) applique au tour suivant
// (`sync/src/clips.ts`, `purgeEmptyClips`). Rangée seulement si l'interrupteur « Supprimer les clips vides » est activé (`claudeAutomations.ts`).
import type { DocStore } from './docStore.ts'

export interface ClaudeEmptyClip {
  /** Secondes depuis 1970 : quand le scan l'a dit vide. */
  at: number
  model: string
}

const ID = /^[\w.-]+$/
/** Au plus ce nombre de clips gardés dans le document (les plus récents) : bien plus que les 6 h où l'enregistreur garde encore le clip. */
export const MAX_EMPTY_CLIPS = 2000

/** Les clips du document ; null s'il existe mais n'a pas la bonne forme (on ne l'écrase jamais). */
const readClips = (file: DocStore): Record<string, ClaudeEmptyClip> | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : null
  }
  try {
    const parsed = JSON.parse(text) as { clips?: unknown }
    if (typeof parsed.clips !== 'object' || parsed.clips === null || Array.isArray(parsed.clips)) return null
    const clips: Record<string, ClaudeEmptyClip> = {}
    for (const [id, value] of Object.entries(parsed.clips)) {
      const { at, model } = (value ?? {}) as Record<string, unknown>
      if (ID.test(id) && typeof at === 'number') clips[id] = { at, model: typeof model === 'string' ? model : '' }
    }
    return clips
  } catch {
    return null
  }
}

export const createClaudeEmptyClips = (file: DocStore, now: () => number = () => Math.floor(Date.now() / 1000)) => ({
  /** Les identifiants signalés vides (aucun si le document manque ou est illisible). */
  ids: (): string[] => Object.keys(readClips(file) ?? {}),
  /** Le scan dit le clip vide : rangé pour House Sync. */
  add: (id: string, model: string): ClaudeEmptyClip => {
    if (!ID.test(id)) throw new Error('identifiant de clip invalide')
    const clips = readClips(file)
    if (clips === null) throw new Error('liste des clips vides illisible : non modifiée')
    const entry: ClaudeEmptyClip = { at: now(), model: model.trim().slice(0, 40) }
    clips[id] = entry
    const kept = Object.entries(clips).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_EMPTY_CLIPS)
    file.write(JSON.stringify({ clips: Object.fromEntries(kept) }))
    return entry
  },
})

export type ClaudeEmptyClipsStore = ReturnType<typeof createClaudeEmptyClips>

/** Sans document (tests, anciens appels) : rien n'est rangé. */
export const NO_CLAUDE_EMPTY_CLIPS: ClaudeEmptyClipsStore = {
  ids: () => [],
  add: () => {
    throw new Error('clips vides non configurés')
  },
}
