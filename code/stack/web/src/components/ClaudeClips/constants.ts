import { MARKER_CLAUDE_SELECTED_CLASS } from '@house/ui'
import type { ClaudeKind } from '@/types'

export const TITLE_TEXT = 'Repérés par Claude'
/** Sous le titre : ce que fait la section. */
export const INTRO_TEXT =
  'Le Claude du mini PC a vu quelque chose dans ces clips : un humain, un oiseau, un chat, un autre animal ou autre chose d’inhabituel. « Garder » les met dans les clips sauvegardés, « Jeter » les rend au ménage habituel.'
export const INTRO_CLASS = 'mt-1 text-[0.85rem] text-muted'
/** L'icône et le nom de chaque catégorie (les mêmes que les alertes du chat, `api/src/lib/aiAlerts.ts`). */
export const KIND_ICON: Record<ClaudeKind, string> = { person: '👤', bird: '🐦', cat: '🐈', animal: '🦊', other: '❓' }
export const KIND_LABEL: Record<ClaudeKind, string> = { person: 'Humain', bird: 'Oiseau', cat: 'Chat', animal: 'Autre animal', other: 'Autre' }
/** Une pastille de la couleur de la catégorie (celle des blocs de la frise), devant son nom. */
const SWATCH_CLASS = 'mr-1.5 inline-block size-3 rounded-sm border align-[-0.1em]'
export const KIND_SWATCH_CLASS: Record<ClaudeKind, string> = {
  person: `${SWATCH_CLASS} ${MARKER_CLAUDE_SELECTED_CLASS.person}`,
  bird: `${SWATCH_CLASS} ${MARKER_CLAUDE_SELECTED_CLASS.bird}`,
  cat: `${SWATCH_CLASS} ${MARKER_CLAUDE_SELECTED_CLASS.cat}`,
  animal: `${SWATCH_CLASS} ${MARKER_CLAUDE_SELECTED_CLASS.animal}`,
  other: `${SWATCH_CLASS} ${MARKER_CLAUDE_SELECTED_CLASS.other}`,
}
export const KEEP_LABEL = 'Garder'
export const DROP_LABEL = 'Jeter'
export const FAILED_TEXT = 'La décision n’a pas pu être envoyée.'
export const SECTION_CLASS = 'mt-8'
export const GRID_CLASS = 'mt-4 grid grid-cols-1 gap-3 lg:grid-cols-4'
export const ITEM_CLASS = 'flex flex-col gap-2'
export const THUMB_CLASS = 'aspect-video w-full bg-black object-cover'
export const THUMB_BOX_CLASS = 'relative aspect-video w-full overflow-hidden bg-black [container-type:size]'
export const THUMB_TURNED_CLASS =
  'absolute left-1/2 top-1/2 aspect-video w-[100cqh] max-w-none -translate-x-1/2 -translate-y-1/2 rotate-90 bg-black object-cover'
export const NOTE_CLASS = 'text-[0.85rem] text-fg'
export const MODEL_CLASS = 'text-[0.75rem] text-muted'
export const ACTIONS_CLASS = 'flex flex-wrap items-center gap-2'
export const FAILED_CLASS = 'text-[0.8rem] text-danger'
