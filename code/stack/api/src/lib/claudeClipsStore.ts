// Les clips repérés par Claude (un humain, un oiseau, un chat, un autre animal ou quelque chose d'inhabituel vus par le Claude du mini PC, `remote/scan/`)
// : le document `claude-clips` de `house_state`. House Sync le lit avant le ménage : un clip repéré n'est jamais effacé (les anciennes entrées jugées « jetées » suivent le ménage habituel).
import { kindOfNote } from './aiAlerts.ts'
import type { DocStore } from './docStore.ts'

/** La catégorie : humain, oiseau, chat, autre animal, autre (inhabituel). Un ancien `animal` est relu chat ou oiseau d'après sa note (`kindOfNote`). */
export type ClaudeKind = 'person' | 'bird' | 'cat' | 'animal' | 'other'
export const CLAUDE_KINDS: readonly ClaudeKind[] = ['person', 'bird', 'cat', 'animal', 'other']
/** L'importance des catégories, de la plus importante à la moins importante : elle décide de la catégorie d'un clip fusionné (et, dans un clip, de celle que choisit le scan). */
export const KIND_IMPORTANCE: readonly ClaudeKind[] = ['person', 'animal', 'bird', 'cat', 'other']

/** Le clip repéré de catégorie la plus importante (le premier en cas d'égalité) ; null sans aucun. */
export const mostImportant = (clips: readonly (ClaudeClip | undefined)[]): ClaudeClip | null => {
  let best: ClaudeClip | null = null
  for (const clip of clips) {
    if (clip && (best === null || KIND_IMPORTANCE.indexOf(clip.kind) < KIND_IMPORTANCE.indexOf(best.kind))) best = clip
  }
  return best
}

export type ClaudeDecision = 'keep' | 'drop'

export interface ClaudeClip {
  kind: ClaudeKind
  note: string
  model: string
  /** Secondes depuis 1970 : quand Claude l'a repéré. */
  at: number
  /** Ancien jugement de l'utilisateur (garder, jeter) : plus écrit (la section « Repérés par Claude » est supprimée), les anciennes entrées restent lisibles. */
  decision: ClaudeDecision | null
}

const ID = /^[\w.-]+$/
export const MAX_CLAUDE_NOTE = 200
export const MAX_CLAUDE_MODEL = 40
/** Au plus ce nombre de clips gardés dans le document (les plus récents). */
export const MAX_CLAUDE_CLIPS = 2000

export const isClaudeKind = (value: unknown): value is ClaudeKind => CLAUDE_KINDS.includes(value as ClaudeKind)
export const isClaudeDecision = (value: unknown): value is ClaudeDecision => value === 'keep' || value === 'drop'

const entryOf = (value: unknown): ClaudeClip | null => {
  if (typeof value !== 'object' || value === null) return null
  const { kind, note, model, at, decision } = value as Record<string, unknown>
  if (!isClaudeKind(kind) || typeof note !== 'string' || typeof model !== 'string' || typeof at !== 'number') return null
  // Les repérés d'avant les catégories (`animal` seulement) : chat ou oiseau d'après la note, à la lecture (réécrits ainsi au prochain enregistrement, rien n'est effacé).
  return { kind: kindOfNote(kind, note), note, model, at, decision: isClaudeDecision(decision) ? decision : null }
}

/** Les clips du document ; null s'il existe mais n'a pas la bonne forme (on ne l'écrase jamais). */
const readClips = (file: DocStore): Record<string, ClaudeClip> | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? {} : null
  }
  try {
    const parsed = JSON.parse(text) as { clips?: unknown }
    if (typeof parsed.clips !== 'object' || parsed.clips === null) return null
    const clips: Record<string, ClaudeClip> = {}
    for (const [id, value] of Object.entries(parsed.clips)) {
      const entry = entryOf(value)
      if (entry && ID.test(id)) clips[id] = entry
    }
    return clips
  } catch {
    return null
  }
}

const save = (file: DocStore, clips: Record<string, ClaudeClip>): void => {
  const kept = Object.entries(clips).sort(([, a], [, b]) => b.at - a.at).slice(0, MAX_CLAUDE_CLIPS)
  file.write(JSON.stringify({ clips: Object.fromEntries(kept) }, null, 2))
}

export const createClaudeClipsStore = (file: DocStore, now: () => number = () => Math.floor(Date.now() / 1000)) => ({
  /** Tous les clips repérés (vide si le document manque ou est illisible). */
  all: (): Readonly<Record<string, ClaudeClip>> => readClips(file) ?? {},
  /** Claude repère un clip : un ancien jugement est gardé ; un `animal` (ancien scan) devient chat ou oiseau d'après sa note. */
  mark: (id: string, kind: ClaudeKind, note: string, model: string): ClaudeClip => {
    if (!ID.test(id)) throw new Error('identifiant de clip invalide')
    const clips = readClips(file)
    if (clips === null) throw new Error('liste des clips repérés illisible : non modifiée')
    const short = note.trim().slice(0, MAX_CLAUDE_NOTE)
    const entry: ClaudeClip = { kind: kindOfNote(kind, short), note: short, model: model.trim().slice(0, MAX_CLAUDE_MODEL), at: now(), decision: clips[id]?.decision ?? null }
    clips[id] = entry
    save(file, clips)
    return entry
  },
})

export type ClaudeClipsStore = ReturnType<typeof createClaudeClipsStore>

/** Sans document (tests, anciens appels) : rien de repéré, rien d'écrit. */
export const NO_CLAUDE_CLIPS: ClaudeClipsStore = {
  all: () => ({}),
  mark: () => {
    throw new Error('clips repérés non configurés')
  },
}
