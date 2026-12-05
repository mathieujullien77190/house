import Markdown from '@/components/Markdown'
import {
  ARTICLE_CLASS,
  ASIDE_CLASS,
  EMPTY_CLASS,
  EMPTY_TEXT,
  GROUP_TITLE_CLASS,
  LIST_CLASS,
  MENU_BUTTON_CLASS,
  MENU_CARET_CLASS,
  MENU_CURRENT_CLASS,
  MENU_LABEL,
  NAV_CLOSED_CLASS,
  NAV_OPEN_CLASS,
  PAGE_BUTTON_CLASS,
  PAGE_CURRENT_CLASS,
  SEARCH_CLASS,
  SEARCH_LABEL,
  SECTION_BUTTON_CLASS,
  SECTION_CLASS,
  WRAP_CLASS,
} from './constants'
import type { DocumentationUIProps } from './types'

/** Le sommaire (à gauche dès 1024 px, replié derrière un bouton sur téléphone), une recherche, et la page. */
const DocumentationUI = ({ catalog, sections, page, theme, query, menuOpen, onQuery, onMenuToggle, onSelect, resolve, onLink, image }: DocumentationUIProps) => {
  const pageButton = (id: string, title: string) => (
    <button type="button" className={id === page.id ? PAGE_CURRENT_CLASS : PAGE_BUTTON_CLASS} aria-current={id === page.id ? 'page' : undefined} onClick={() => onSelect(id)}>
      {title}
    </button>
  )
  return (
    <div className={WRAP_CLASS}>
      <aside className={ASIDE_CLASS}>
        <button type="button" className={MENU_BUTTON_CLASS} aria-expanded={menuOpen} aria-controls="docs-nav" onClick={onMenuToggle}>
          <span className={MENU_CARET_CLASS} aria-hidden="true">
            {menuOpen ? '▼' : '▶'}
          </span>
          <span>{MENU_LABEL}</span>
          <span className={MENU_CURRENT_CLASS}>{page.title}</span>
        </button>
        <nav id="docs-nav" aria-label={MENU_LABEL} className={menuOpen ? NAV_OPEN_CLASS : NAV_CLOSED_CLASS}>
          <input type="search" className={SEARCH_CLASS} value={query} placeholder={SEARCH_LABEL} aria-label={SEARCH_LABEL} onChange={(event) => onQuery(event.target.value)} />
          {sections.length === 0 ? <p className={EMPTY_CLASS}>{EMPTY_TEXT}</p> : null}
          {query === '' ? <div className={SECTION_CLASS}>{pageButton(catalog.home.id, catalog.home.title)}</div> : null}
          {sections.map((section) => (
            <section key={section.page.id} className={SECTION_CLASS} aria-label={section.page.title}>
              <button type="button" className={SECTION_BUTTON_CLASS} aria-current={section.page.id === page.id ? 'page' : undefined} onClick={() => onSelect(section.page.id)}>
                {section.page.title}
              </button>
              {section.groups.map((group, i) => (
                <div key={i}>
                  {group.title ? <h3 className={GROUP_TITLE_CLASS}>{group.title}</h3> : null}
                  <ul className={LIST_CLASS}>
                    {group.pages.map((entry) => (
                      <li key={entry.id}>{pageButton(entry.id, entry.title)}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
          ))}
        </nav>
      </aside>
      <article className={ARTICLE_CLASS}>
        <Markdown source={page.source} theme={theme} resolve={resolve} onLink={onLink} image={image} />
      </article>
    </div>
  )
}

export default DocumentationUI
