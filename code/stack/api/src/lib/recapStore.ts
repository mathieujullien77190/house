// Les récaps du Claude du mini PC (`remote/ai/`, `house-recap.timer`) : la nuit (à 8 h) et la journée (à 20 h), une liste de points que
// l'utilisateur note (intéressant, pas intéressant) ; les notes servent aux récaps suivants. Le document `ai-recaps` de
// `house_state`. Un document illisible n'est jamais écrasé.
import { randomUUID } from 'node:crypto'
import type { DocStore } from './docStore.ts'

export type RecapKind = 'night' | 'day'
export type RecapRating = 'interesting' | 'boring'

export interface RecapPoint {
  id: string
  /** Markdown simple, liens `house:` compris. */
  text: string
  rating: RecapRating | null
  /** Claude le juge pas intéressant pour l'utilisateur : rangé sous « Voir plus ». */
  more: boolean
}

export interface Recap {
  id: string
  kind: RecapKind
  /** La période couverte (secondes depuis 1970). */
  from: number
  to: number
  /** Quand Claude l'a écrit. */
  at: number
  title: string
  summary: string
  points: RecapPoint[]
}

export const RECAP_KINDS: RecapKind[] = ['night', 'day']
export const RECAP_RATINGS: RecapRating[] = ['interesting', 'boring']
/** Les notes d'avant (quatre boutons), relues comme les deux d'aujourd'hui. */
const OLD_RATINGS: Record<string, RecapRating> = { exceptional: 'interesting', weird: 'interesting', boring: 'boring' }
export const MAX_RECAPS = 120
export const MAX_RECAP_POINTS = 80
export const MAX_RECAP_TITLE = 200
export const MAX_RECAP_SUMMARY = 4000
export const MAX_RECAP_POINT = 2000
/** Les points notés rendus à Claude pour le récap suivant (les plus récents). */
export const MAX_FEEDBACK = 80
/** La mémoire de Claude : ce qu'il a appris des notes sur ce qui compte pour l'utilisateur, réécrite à chaque récap. */
export const MAX_RECAP_FOCUS = 6000
export const RECAP_ID = /^[\w-]{1,64}$/

export const isRecapKind = (value: unknown): value is RecapKind => RECAP_KINDS.includes(value as RecapKind)
export const isRecapRating = (value: unknown): value is RecapRating => RECAP_RATINGS.includes(value as RecapRating)

const pointOf = (value: unknown): RecapPoint | null => {
  if (typeof value !== 'object' || value === null) return null
  const { id, text, rating, more } = value as Record<string, unknown>
  if (typeof id !== 'string' || typeof text !== 'string') return null
  return { id, text, rating: isRecapRating(rating) ? rating : (OLD_RATINGS[String(rating)] ?? null), more: more === true }
}

const recapOf = (value: unknown): Recap | null => {
  if (typeof value !== 'object' || value === null) return null
  const { id, kind, from, to, at, title, summary, points } = value as Record<string, unknown>
  if (typeof id !== 'string' || !isRecapKind(kind) || typeof from !== 'number' || typeof to !== 'number' || typeof at !== 'number') return null
  if (typeof title !== 'string' || typeof summary !== 'string' || !Array.isArray(points)) return null
  return { id, kind, from, to, at, title, summary, points: points.map(pointOf).filter((point): point is RecapPoint => point !== null) }
}

interface RecapDoc {
  recaps: Recap[]
  focus: string
}

/** Les récaps (le plus récent d'abord) et la mémoire de Claude ; vides si le document manque, null s'il est illisible. */
const readDoc = (file: DocStore): RecapDoc | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? { recaps: [], focus: '' } : null
  }
  try {
    const parsed = JSON.parse(text) as { recaps?: unknown; focus?: unknown }
    if (!Array.isArray(parsed.recaps)) return null
    return { recaps: parsed.recaps.map(recapOf).filter((recap): recap is Recap => recap !== null), focus: typeof parsed.focus === 'string' ? parsed.focus : '' }
  } catch {
    return null
  }
}
const readRecaps = (file: DocStore): Recap[] | null => readDoc(file)?.recaps ?? null

const UNREADABLE = 'récaps illisibles : non modifiés'

export interface NewRecap {
  kind: RecapKind
  from: number
  to: number
  title: string
  summary: string
  /** Un texte (point montré), ou `{text, more}` (`more` : rangé sous « Voir plus »). */
  points: (string | { text: string; more?: boolean })[]
  /** La mémoire de Claude mise à jour ; absente : l'ancienne est gardée. */
  focus?: string
}

export const createRecapStore = (file: DocStore, now: () => number = () => Math.floor(Date.now() / 1000), newId: () => string = randomUUID) => {
  const loadDoc = (): RecapDoc => {
    const doc = readDoc(file)
    if (doc === null) throw new Error(UNREADABLE)
    return doc
  }
  const load = (): Recap[] => loadDoc().recaps
  const save = (recaps: Recap[], focus: string = loadDoc().focus) => file.write(JSON.stringify({ focus, recaps: recaps.slice(0, MAX_RECAPS) }))
  return {
    /** Tous les récaps gardés, le plus récent d'abord. */
    all: (): Recap[] => readRecaps(file) ?? [],
    /** Un récap de Claude ; un récap de même sorte et même période le remplace (notes gardées pour un texte identique). */
    add: (input: NewRecap): Recap => {
      const recaps = load()
      const previous = recaps.find((recap) => recap.kind === input.kind && recap.from === input.from && recap.to === input.to)
      const ratingOf = (text: string) => previous?.points.find((point) => point.text === text)?.rating ?? null
      const recap: Recap = {
        id: newId(),
        kind: input.kind,
        from: input.from,
        to: input.to,
        at: now(),
        title: input.title.trim().slice(0, MAX_RECAP_TITLE),
        summary: input.summary.trim().slice(0, MAX_RECAP_SUMMARY),
        points: input.points
          .slice(0, MAX_RECAP_POINTS)
          .map((point) => (typeof point === 'string' ? { text: point, more: false } : { text: point.text, more: point.more === true }))
          .map((point) => ({ ...point, text: point.text.trim().slice(0, MAX_RECAP_POINT) }))
          .filter((point) => point.text !== '')
          .map((point) => ({ id: newId(), text: point.text, rating: ratingOf(point.text), more: point.more })),
      }
      const focus = input.focus === undefined ? loadDoc().focus : input.focus.trim().slice(0, MAX_RECAP_FOCUS)
      save([recap, ...recaps.filter((other) => other !== previous)].sort((a, b) => b.to - a.to || b.at - a.at), focus)
      return recap
    },
    /** L'utilisateur note un point (null : retire la note) ; false si le point n'existe pas. */
    rate: (recapId: string, pointId: string, rating: RecapRating | null): boolean => {
      const recaps = load()
      const point = recaps.find((recap) => recap.id === recapId)?.points.find((entry) => entry.id === pointId)
      if (!point) return false
      point.rating = rating
      save(recaps)
      return true
    },
    /** La mémoire de Claude sur ce qui compte pour l'utilisateur (vide au début). */
    focus: (): string => readDoc(file)?.focus ?? '',
    /** Les points notés les plus récents, pour que Claude apprenne ce qui compte pour l'utilisateur. */
    feedback: (): { at: number; kind: RecapKind; text: string; rating: RecapRating; more: boolean }[] =>
      (readRecaps(file) ?? [])
        .flatMap((recap) => recap.points.filter((point) => point.rating !== null).map((point) => ({ at: recap.to, kind: recap.kind, text: point.text, rating: point.rating as RecapRating, more: point.more })))
        .slice(0, MAX_FEEDBACK),
  }
}

export type RecapStore = ReturnType<typeof createRecapStore>
