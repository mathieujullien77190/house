import {
  ARTICLE_CLASS,
  ASIDE_CLASS,
  EMPTY_CLASS,
  GROUP_TITLE_CLASS,
  LIST_CLASS,
  MENU_BUTTON_CLASS,
  MENU_CARET_CLASS,
  MENU_CURRENT_CLASS,
  NAV_CLOSED_CLASS,
  NAV_OPEN_CLASS,
  NEXT_HINT,
  PAGE_BUTTON_CLASS,
  PAGE_CURRENT_CLASS,
  PAGER_CLASS,
  PAGER_HINT_CLASS,
  PAGER_NEXT_CLASS,
  PAGER_PREVIOUS_CLASS,
  PREVIOUS_HINT,
  SEARCH_CLASS,
  SECTION_CLASS,
  SECTION_TITLE_CLASS,
  WRAP_CLASS,
} from './constants'
import type { DocsLayoutProps } from './types'

/**
 * Une documentation : le sommaire par rubriques (à gauche dès 1024 px, replié derrière un bouton sur téléphone), une recherche, la page
 * et ses voisines. Tout vient du parent, qui tient la page affichée, la recherche et l'état du menu.
 */
const DocsLayout = ({
  sections,
  current,
  currentTitle,
  onSelect,
  query,
  onQuery,
  searchLabel,
  emptyText,
  menuOpen,
  onMenuToggle,
  menuLabel,
  previous,
  next,
  children,
}: DocsLayoutProps) => {
  return (
    <div className={WRAP_CLASS}>
      <aside className={ASIDE_CLASS}>
        <button type="button" className={MENU_BUTTON_CLASS} aria-expanded={menuOpen} aria-controls="docs-nav" onClick={onMenuToggle}>
          <span className={MENU_CARET_CLASS} aria-hidden="true">
            {menuOpen ? '▼' : '▶'}
          </span>
          <span>{menuLabel}</span>
          <span className={MENU_CURRENT_CLASS}>{currentTitle}</span>
        </button>
        <nav id="docs-nav" aria-label={menuLabel} className={menuOpen ? NAV_OPEN_CLASS : NAV_CLOSED_CLASS}>
          <input type="search" className={SEARCH_CLASS} value={query} placeholder={searchLabel} aria-label={searchLabel} onChange={(event) => onQuery(event.target.value)} />
          {sections.length === 0 ? <p className={EMPTY_CLASS}>{emptyText}</p> : null}
          {sections.map((section) => (
            <section key={section.id} className={SECTION_CLASS} aria-label={section.title}>
              <h2 className={SECTION_TITLE_CLASS}>{section.title}</h2>
              {section.groups.map((group) => (
                <div key={group.id}>
                  {group.title ? <h3 className={GROUP_TITLE_CLASS}>{group.title}</h3> : null}
                  <ul className={LIST_CLASS}>
                    {group.pages.map((page) => (
                      <li key={page.id}>
                        <button
                          type="button"
                          className={page.id === current ? PAGE_CURRENT_CLASS : PAGE_BUTTON_CLASS}
                          aria-current={page.id === current ? 'page' : undefined}
                          onClick={() => onSelect(page.id)}
                        >
                          {page.title}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">
        <article className={ARTICLE_CLASS}>{children}</article>
        {previous || next ? (
          <nav className={PAGER_CLASS} aria-label={`${menuLabel} : pages voisines`}>
            {previous ? (
              <button type="button" className={PAGER_PREVIOUS_CLASS} onClick={() => onSelect(previous.id)}>
                <span className={PAGER_HINT_CLASS}>{PREVIOUS_HINT}</span>
                {previous.title}
              </button>
            ) : null}
            {next ? (
              <button type="button" className={PAGER_NEXT_CLASS} onClick={() => onSelect(next.id)}>
                <span className={PAGER_HINT_CLASS}>{NEXT_HINT}</span>
                {next.title}
              </button>
            ) : null}
          </nav>
        ) : null}
      </div>
    </div>
  )
}

export default DocsLayout
