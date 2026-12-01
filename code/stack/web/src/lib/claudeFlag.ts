import type { ClaudeKind, EventRow } from '@/types'

/** Le clip est repéré par le Claude du mini PC (quelle que soit la catégorie) : il est montré de la couleur de sa catégorie (frise, warnings de la vue 3D). Il est gardé : House Sync ne l'efface jamais. */
export const isClaudeFlagged = (event: EventRow): boolean => !!event.claude

/** La catégorie vue par Claude dans le clip (sa couleur), ou null s'il n'est pas repéré. */
export const claudeKindOf = (event: EventRow): ClaudeKind | null => event.claude?.kind ?? null
