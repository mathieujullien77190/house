import type { AlarmsState } from '@/types'
import { SOUND_COUNT } from './constants'
import type { SlotRow } from './types'

const pad = (value: number): string => String(value).padStart(2, '0')

/** Les 48 créneaux de la journée, de « 00:00 » à « 23:30 ». */
export const SLOT_TIMES: string[] = Array.from({ length: 48 }, (_, index) => `${pad(Math.floor(index / 2))}:${index % 2 === 0 ? '00' : '30'}`)

/** Le son d'un créneau, choisi tout seul : les quatre sons se suivent d'un créneau à l'autre (1, 2, 3, 4, 1…). */
export const soundOf = (time: string): number => (SLOT_TIMES.indexOf(time) % SOUND_COUNT) + 1

/** L'état de la page une fois `patch` appliqué (la page le montre avant la réponse de l'API). */
export const withPatch = (state: AlarmsState, patch: Record<string, number | null>): AlarmsState => {
  const slots = { ...state.slots }
  for (const [time, sound] of Object.entries(patch)) {
    if (sound === null) delete slots[time]
    else slots[time] = sound
  }
  return { ...state, slots }
}

/** Une ligne par créneau de la journée. */
export const rowsOf = (state: AlarmsState): SlotRow[] => SLOT_TIMES.map((time) => ({ time, on: time in state.slots }))

export const countText = (count: number): string => (count === 0 ? 'Aucun créneau activé.' : count === 1 ? '1 créneau activé.' : `${count} créneaux activés.`)
