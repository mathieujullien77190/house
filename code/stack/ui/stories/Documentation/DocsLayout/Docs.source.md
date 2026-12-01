```tsx
import { DocsLayout, Markdown } from '@house/ui'

<DocsLayout
  sections={sections}
  current={page.id}
  currentTitle={page.title}
  onSelect={openPage}
  query={query}
  onQuery={setQuery}
  searchLabel="Chercher dans les titres"
  emptyText="Aucune page ne correspond."
  menuOpen={menuOpen}
  onMenuToggle={() => setMenuOpen(!menuOpen)}
  menuLabel="Sommaire"
  previous={previous}
  next={next}
>
  <Markdown source={page.source} onLink={openPage} />
</DocsLayout>
```
