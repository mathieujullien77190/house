// La conversation de l'onglet « IA » de la WebApp avec le Claude du mini PC (`remote/ai/`) : le document `ai-chat` de `house_state`.
// L'utilisateur pose une question (action de l'utilisateur) ; le service `house-ai` du mini PC la prend, la pose à `claude -p` (lecture seule)
// et rend la réponse. Une seule question à la fois. Un document illisible n'est jamais écrasé.
import { randomUUID } from 'node:crypto'
import type { DocStore } from './docStore.ts'

export type AiRole = 'user' | 'assistant' | 'reset'
export type AiStatus = 'pending' | 'working' | 'done' | 'error'

export interface AiMessage {
  id: string
  role: AiRole
  text: string
  /** Secondes depuis 1970. */
  at: number
  /** Seulement pour une question : en attente, en cours, répondue, en échec. */
  status?: AiStatus
}

interface AiDoc {
  /** La session de `claude -p` qui garde le fil (reprise avec `--resume`) ; null : la prochaine question en ouvre une nouvelle. */
  session: string | null
  messages: AiMessage[]
  /** Secondes depuis 1970 : jusqu'où le chat a été vu, sur n'importe quel appareil (la pastille des non lus est commune à tous). */
  seenAt: number
}

export const MAX_AI_QUESTION = 8000
export const MAX_AI_ANSWER = 100_000
export const MAX_AI_SESSION = 100
/** Au plus ce nombre de messages gardés (les plus récents). */
export const MAX_AI_MESSAGES = 2000
export const AI_ID = /^[\w-]{1,64}$/

const ROLES: AiRole[] = ['user', 'assistant', 'reset']
const STATUSES: AiStatus[] = ['pending', 'working', 'done', 'error']

const messageOf = (value: unknown): AiMessage | null => {
  if (typeof value !== 'object' || value === null) return null
  const { id, role, text, at, status } = value as Record<string, unknown>
  if (typeof id !== 'string' || !ROLES.includes(role as AiRole) || typeof text !== 'string' || typeof at !== 'number') return null
  const message: AiMessage = { id, role: role as AiRole, text, at }
  if (STATUSES.includes(status as AiStatus)) message.status = status as AiStatus
  return message
}

/** Le document ; vide s'il n'existe pas, null s'il est illisible (jamais écrasé). */
const readDoc = (file: DocStore): AiDoc | null => {
  let text: string
  try {
    text = file.read()
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === 'ENOENT' ? { session: null, messages: [], seenAt: 0 } : null
  }
  try {
    const parsed = JSON.parse(text) as { session?: unknown; messages?: unknown; seenAt?: unknown }
    if (!Array.isArray(parsed.messages)) return null
    const messages = parsed.messages.map(messageOf).filter((message): message is AiMessage => message !== null)
    return { session: typeof parsed.session === 'string' ? parsed.session : null, messages, seenAt: typeof parsed.seenAt === 'number' ? parsed.seenAt : 0 }
  } catch {
    return null
  }
}

const UNREADABLE = 'conversation illisible : non modifiée'

const save = (file: DocStore, doc: AiDoc): void => {
  file.write(JSON.stringify({ session: doc.session, messages: doc.messages.slice(-MAX_AI_MESSAGES), seenAt: doc.seenAt }))
}

/** La question encore à traiter (en attente, ou en cours si le service s'est arrêté au milieu). */
const openQuestion = (doc: AiDoc): AiMessage | undefined => doc.messages.find((message) => message.role === 'user' && (message.status === 'pending' || message.status === 'working'))

export const createAiChatStore = (file: DocStore, now: () => number = () => Math.floor(Date.now() / 1000), newId: () => string = randomUUID) => {
  const load = (): AiDoc => {
    const doc = readDoc(file)
    if (doc === null) throw new Error(UNREADABLE)
    return doc
  }
  return {
    /** Toute la conversation (vide si le document manque ou est illisible). */
    messages: (): AiMessage[] => readDoc(file)?.messages ?? [],
    /** Jusqu'où le chat a été vu (secondes depuis 1970, 0 : jamais). */
    seenAt: (): number => readDoc(file)?.seenAt ?? 0,
    /** Le chat est vu à l'instant, sur un appareil : la pastille des non lus repart de zéro sur tous. Ne recule jamais. */
    markSeen: (): number => {
      const doc = load()
      doc.seenAt = Math.max(doc.seenAt, now())
      save(file, doc)
      return doc.seenAt
    },
    /** La question en attente ou en cours, avec la session à reprendre ; null s'il n'y en a pas. */
    next: (): { id: string; text: string; session: string | null; status: AiStatus } | null => {
      const doc = readDoc(file)
      const question = doc ? openQuestion(doc) : undefined
      return doc && question ? { id: question.id, text: question.text, session: doc.session, status: question.status as AiStatus } : null
    },
    /** L'utilisateur pose une question ; null si une autre n'est pas encore répondue. */
    ask: (text: string): AiMessage | null => {
      const doc = load()
      if (openQuestion(doc)) return null
      const message: AiMessage = { id: newId(), role: 'user', text: text.slice(0, MAX_AI_QUESTION), at: now(), status: 'pending' }
      doc.messages.push(message)
      save(file, doc)
      return message
    },
    /** Le service du mini PC commence la question ; false si elle n'est pas à traiter. */
    start: (id: string): boolean => {
      const doc = load()
      const question = openQuestion(doc)
      if (question?.id !== id) return false
      question.status = 'working'
      save(file, doc)
      return true
    },
    /** La réponse (ou l'erreur) de Claude ; false si la question n'est pas à traiter. */
    answer: (id: string, text: string, session: string | null, error: boolean): boolean => {
      const doc = load()
      const question = openQuestion(doc)
      if (question?.id !== id) return false
      question.status = error ? 'error' : 'done'
      if (session !== null) doc.session = session.slice(0, MAX_AI_SESSION)
      doc.messages.push({ id: newId(), role: 'assistant', text: text.slice(0, MAX_AI_ANSWER), at: now(), status: error ? 'error' : 'done' })
      save(file, doc)
      return true
    },
    /** Un message de la maison (une alerte d'une caméra, `aiAlerts.ts`) : ajouté à la conversation, même pendant une question. */
    notify: (text: string): AiMessage => {
      const doc = load()
      const message: AiMessage = { id: newId(), role: 'assistant', text: text.slice(0, MAX_AI_ANSWER), at: now(), status: 'done' }
      doc.messages.push(message)
      save(file, doc)
      return message
    },
    /** L'utilisateur abandonne la question en cours ; false s'il n'y en a pas. */
    cancel: (): boolean => {
      const doc = load()
      const question = openQuestion(doc)
      if (!question) return false
      question.status = 'error'
      doc.messages.push({ id: newId(), role: 'assistant', text: 'Question annulée.', at: now(), status: 'error' })
      save(file, doc)
      return true
    },
  }
}

export type AiChatStore = ReturnType<typeof createAiChatStore>
