// Les clips repérés par Claude (un humain, un oiseau, un chat, un autre animal ou quelque chose d'inhabituel vus par le Claude du mini PC, `remote/scan/`)
// et ce que l'utilisateur en a décidé :
// le document `claude-clips` de `house_state`. House Sync le lit avant le ménage : un clip repéré pas encore jugé n'est jamais effacé.
import { kindOfNote } from './aiAlerts.ts'
import type { DocStore } from './docStore.ts'

/** La catégorie : humain, oiseau, chat, autre animal, autre (inhabituel). Un ancien `animal` est relu chat ou oiseau d'après sa note (`kindOfNote`). */
export type ClaudeKind = 'person' | 'bird' | 'cat' | 'animal' | 'other'
export const CLAUDE_KINDS: readonly ClaudeKind[] = ['person', 'bird', 'cat', 'animal', 'other']
export type ClaudeDecision = 'keep' | 'drop'

export interface ClaudeClip {
  kind: ClaudeKind
  note: string
  model: string
  /** Secondes depuis 1970 : quand Claude l'a repéré. */
  at: number
  /** null tant que l'utilisateur n'a pas jugé. */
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
  /** Les identifiants pas encore jugés. */
  pending: (): string[] => Object.entries(readClips(file) ?? {}).filter(([, clip]) => clip.decision === null).map(([id]) => id),
  /** Claude repère un clip : une décision déjà prise est gardée ; un `animal` (ancien scan) devient chat ou oiseau d'après sa note. */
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
  /** L'utilisateur juge un clip repéré ; false s'il n'a pas été repéré. */
  decide: (id: string, decision: ClaudeDecision): boolean => {
    const clips = readClips(file)
    if (clips === null) throw new Error('liste des clips repérés illisible : non modifiée')
    const clip = clips[id]
    if (!clip) return false
    clips[id] = { ...clip, decision }
    save(file, clips)
    return true
  },
})

export type ClaudeClipsStore = ReturnType<typeof createClaudeClipsStore>

/** Sans document (tests, anciens appels) : rien de repéré, rien d'écrit. */
export const NO_CLAUDE_CLIPS: ClaudeClipsStore = {
  all: () => ({}),
  pending: () => [],
  mark: () => {
    throw new Error('clips repérés non configurés')
  },
  decide: () => false,
}
