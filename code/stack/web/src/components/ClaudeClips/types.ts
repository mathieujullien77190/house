import type { EventRow } from '@/types'

export interface ClaudeClipsProps {
  apiKey: string
  /** Ouvre le détail de la caméra du clip, le clip lancé. */
  onOpenCamera?: (camera: string, eventId?: string) => void
}

export interface ClaudeClipsUIProps {
  /** Les clips repérés pas encore jugés (vide : la section ne s'affiche pas). */
  events: EventRow[]
  /** La durée de la vidéo de chaque clip (secondes), une fois lue. */
  durations: Record<string, number>
  onDuration: (id: string, seconds: number) => void
  /** Les clips dont la décision n'a pas pu être envoyée. */
  failed: ReadonlySet<string>
  onOpen: (id: string) => void
  onDecide: (id: string, decision: 'keep' | 'drop') => void
}
