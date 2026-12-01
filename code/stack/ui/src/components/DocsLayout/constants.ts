/** Une colonne sur téléphone ; dès 1024 px, le sommaire à gauche (16 rem) et la page à droite. */
export const WRAP_CLASS = 'mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[16rem_minmax(0,1fr)] lg:gap-8'
export const ASIDE_CLASS = 'lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:self-start lg:overflow-y-auto'
/** Le bouton du sommaire, seulement sur téléphone. */
export const MENU_BUTTON_CLASS =
  'flex min-h-11 w-full items-center gap-2 rounded-lg border border-line bg-card px-3 text-left text-[0.95rem] font-semibold text-fg lg:hidden'
export const MENU_CARET_CLASS = 'text-[0.8rem] text-muted'
export const MENU_CURRENT_CLASS = 'min-w-0 truncate font-normal text-muted'
export const NAV_OPEN_CLASS = 'mt-2 block lg:mt-0'
export const NAV_CLOSED_CLASS = 'hidden lg:block'
export const SEARCH_CLASS = 'mb-3 min-h-10 w-full rounded-lg border border-line bg-card px-3 text-[0.95rem] text-fg lg:min-h-8 lg:text-[0.9rem]'
export const SECTION_CLASS = 'mb-3'
export const SECTION_TITLE_CLASS = 'mb-1 text-[0.75rem] font-semibold tracking-wider text-muted uppercase'
export const GROUP_TITLE_CLASS = 'mt-2 mb-0.5 pl-2 text-[0.85rem] font-semibold text-fg'
export const LIST_CLASS = 'm-0 list-none p-0'
export const PAGE_BUTTON_CLASS =
  'block min-h-10 w-full rounded-md px-2 py-1.5 text-left text-[0.92rem] text-fg hover:bg-card lg:min-h-0 lg:py-1 lg:text-[0.88rem]'
export const PAGE_CURRENT_CLASS =
  'block min-h-10 w-full rounded-md bg-accent/15 px-2 py-1.5 text-left text-[0.92rem] font-semibold text-accent lg:min-h-0 lg:py-1 lg:text-[0.88rem]'
export const EMPTY_CLASS = 'text-[0.9rem] text-muted'
export const ARTICLE_CLASS = 'min-w-0 rounded-xl border border-line bg-card px-4 py-4 lg:px-6 lg:py-5'
export const PAGER_CLASS = 'mt-4 grid grid-cols-2 gap-3'
export const PAGER_BUTTON_CLASS = 'min-h-11 rounded-lg border border-line bg-card px-3 py-2 text-[0.88rem] text-fg hover:border-accent'
export const PAGER_PREVIOUS_CLASS = `${PAGER_BUTTON_CLASS} text-left`
export const PAGER_NEXT_CLASS = `col-start-2 ${PAGER_BUTTON_CLASS} text-right`
export const PAGER_HINT_CLASS = 'block text-[0.75rem] text-muted'
export const PREVIOUS_HINT = '← Précédente'
export const NEXT_HINT = 'Suivante →'
