import type { RefObject } from 'react'
import type { AiMessage, AiState, Recap, RecapRating, TabId } from '@/types'

export interface AiChatProps {
  apiKey: string
  /** Un lien de Claude vers une page de la WebApp. */
  onTab?: (tab: TabId) => void
  /** Un lien de Claude vers une caméra : un clip (`eventId`) et/ou l'image d'un instant (`at`, secondes). */
  onOpenCamera?: (camera: string, eventId?: string, at?: number) => void
  /** Plus de 0 (et change) : arrivée depuis le bouton de Claude d'une caméra, la conversation descend en bas et le champ prend la main. */
  focusInput?: number
  /** La croix de la fenêtre du chat. */
  onClose?: () => void
}

/** Où mène un lien d'une réponse : `house:tab/<page>`, `house:clip/<caméra>/<id>?at=`, `house:camera/<caméra>?at=`, ou une page web. */
export type AiTarget =
  | { kind: 'tab'; tab: TabId }
  | { kind: 'clip'; camera: string; id: string; at?: number }
  | { kind: 'camera'; camera: string; at?: number }
  | { kind: 'web'; href: string }

/** Un lien de la maison (pas une page web, ouverte par le navigateur) : ce que la conversation ouvre elle-même. */
export type AiHouseTarget = Exclude<AiTarget, { kind: 'web' }>

export type AiInline = { kind: 'text' | 'bold' | 'code'; text: string } | { kind: 'link'; text: string; target: AiTarget | null }

export type AiBlock = { kind: 'paragraph' | 'heading' | 'code'; text: string } | { kind: 'list'; items: string[] }

/** Un élément de la conversation, dans l'ordre du temps : un message ou un récap. */
export type AiItem = { kind: 'message'; at: number; message: AiMessage } | { kind: 'recap'; at: number; recap: Recap }

export interface AiChatUIProps {
  /** Null tant que la conversation n'est pas lue. */
  state: AiState | null
  /** Messages et récaps mêlés dans l'ordre du temps. */
  items: AiItem[]
  /** Les messages plus anciens pas montrés (0 : tout est là). */
  hidden: number
  onMore: () => void
  /** Noter un point d'un récap (la même note une seconde fois la retire). */
  onRate: (recap: string, point: string, rating: RecapRating) => void
  /** Les récaps dont « Voir plus » est ouvert. */
  openRecaps: ReadonlySet<string>
  onToggleRecap: (recap: string) => void
  draft: string
  /** Les lignes du champ : il grandit avec la question. */
  rows: number
  onDraft: (text: string) => void
  /** Le champ prend la main (le clavier du téléphone s'ouvre) : la conversation redescend en bas. */
  onFocus: () => void
  onSend: () => void
  onCancel: () => void
  /** Un clic sur un lien de la maison (page, clip, image d'une caméra). */
  onLink: (target: AiHouseTarget) => void
  /** Un envoi est en route. */
  busy: boolean
  /** Le message d'erreur du dernier envoi ou de la dernière lecture. */
  error: string
  /** Secondes depuis le début du travail de Claude sur la question en cours (null : pas commencé). */
  elapsed: number | null
  now: number
  /** La zone des messages, qui défile seule dans la fenêtre. */
  listRef: RefObject<HTMLDivElement | null>
  onClose?: () => void
  inputRef: RefObject<HTMLTextAreaElement | null>
}
