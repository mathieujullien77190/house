import type { EventRow } from '@/types'

/** Le clip est repéré par le Claude du mini PC (une personne ou un animal) et l'utilisateur ne l'a pas jeté : il est montré en rouge (frise, warnings de la vue 3D). */
export const isClaudeFlagged = (event: EventRow): boolean => !!event.claude && event.claude.decision !== 'drop'
