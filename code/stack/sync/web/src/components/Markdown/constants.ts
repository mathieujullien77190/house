/** Les classes du texte de la documentation : une par propriété, lisible de 360 px à l'écran de bureau, sans défilement horizontal de la page. */
export const WRAP_CLASS = 'min-w-0 text-[0.95rem] leading-relaxed text-fg [overflow-wrap:anywhere]'
export const HEADING_CLASS: Record<1 | 2 | 3 | 4 | 5 | 6, string> = {
  1: 'mt-0 mb-3 scroll-mt-20 text-[1.4rem] font-semibold leading-tight',
  2: 'mt-7 mb-2 scroll-mt-20 text-[1.15rem] font-semibold text-accent',
  3: 'mt-5 mb-1.5 scroll-mt-20 text-[1rem] font-semibold',
  4: 'mt-4 mb-1 scroll-mt-20 text-[0.95rem] font-semibold text-muted',
  5: 'mt-4 mb-1 scroll-mt-20 text-[0.9rem] font-semibold text-muted',
  6: 'mt-4 mb-1 scroll-mt-20 text-[0.85rem] font-semibold text-muted',
}
export const PARAGRAPH_CLASS = 'my-2'
export const LIST_CLASS = { ordered: 'my-2 list-decimal space-y-1 pl-6', bullets: 'my-2 list-disc space-y-1 pl-6' } as const
export const SUBLIST_CLASS = { ordered: 'mt-1 list-decimal space-y-1 pl-5', bullets: 'mt-1 list-[circle] space-y-1 pl-5' } as const
export const CODE_CLASS = 'rounded bg-bg px-1 py-0.5 font-mono text-[0.85em]'
export const PRE_CLASS = 'my-3 overflow-x-auto rounded-lg border border-line bg-bg px-3 py-2 font-mono text-[0.8rem] leading-relaxed whitespace-pre'
export const TABLE_WRAP_CLASS = 'my-3 overflow-x-auto'
export const TABLE_CLASS = 'w-full border-collapse text-[0.88rem]'
export const HEAD_CELL_CLASS = 'border-b-2 border-line px-2 py-1.5 text-left align-bottom font-semibold'
export const CELL_CLASS = 'border-b border-line px-2 py-1.5 align-top'
export const QUOTE_CLASS = 'my-3 rounded-r-lg border-l-4 border-accent bg-bg px-3 py-1'
export const LINK_CLASS = 'text-accent underline decoration-dotted underline-offset-2 hover:text-fg'
export const RULE_CLASS = 'my-6 border-line'
/** Les ancres des intertitres portent ce préfixe : elles ne se confondent pas avec les autres éléments de la page. */
export const ANCHOR_PREFIX = 'doc-'
export const MERMAID_LANG = 'mermaid'
/** Une image d'un README (schéma de montage) : à la largeur de la page au plus, sans défilement horizontal. */
export const IMAGE_CLASS = 'my-2 block h-auto max-w-full rounded-lg border border-line bg-white'
export const IMAGE_BUTTON_CLASS = 'block w-full cursor-zoom-in border-0 bg-transparent p-0 text-left'
export const ZOOM_OVERLAY_CLASS = 'fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-black/85 p-2'
export const ZOOM_IMAGE_CLASS = 'max-h-full max-w-full rounded-lg bg-white object-contain'
export const ZOOM_CLOSE_LABEL = 'Fermer'
