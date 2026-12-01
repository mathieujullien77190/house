import type { EventRow } from '@/types'

/** Le clip est repéré par le Claude du mini PC (une personne ou un animal) : il est montré en rouge (frise, warnings de la vue 3D), même gardé ou jeté par l'utilisateur. */
export const isClaudeFlagged = (event: EventRow): boolean => !!event.claude
