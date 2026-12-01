import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { DocsLayout, Markdown, type DocsNavSection } from '../../../src'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './DocsLayout.en.md?raw'
import fr from './DocsLayout.fr.md?raw'
import docsCode from './Docs.source.md?raw'

const SECTIONS: DocsNavSection[] = [
  { id: 'vue', title: 'Vue d’ensemble', groups: [{ id: 'vue', pages: [{ id: 'systeme', title: 'Le système' }, { id: 'reseau', title: 'Réseau et adresses' }] }] },
  {
    id: 'apps',
    title: 'Applications',
    groups: [
      { id: 'webapp', title: 'WebApp', pages: [{ id: 'webapp', title: 'La WebApp' }, { id: 'webapp-camera', title: 'Page d’une caméra' }] },
      { id: 'sync', title: 'House Sync', pages: [{ id: 'sync', title: 'House Sync' }] },
    ],
  },
]

const PAGES = SECTIONS.flatMap((section) => section.groups.flatMap((group) => group.pages))

/** La démo tient la page affichée, la recherche et le menu, comme le ferait l'app. */
const Docs = () => {
  const [current, setCurrent] = useState('systeme')
  const [query, setQuery] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const index = PAGES.findIndex((page) => page.id === current)
  const needle = query.toLowerCase()
  const sections = SECTIONS.map((section) => ({
    ...section,
    groups: section.groups.map((group) => ({ ...group, pages: group.pages.filter((page) => page.title.toLowerCase().includes(needle)) })).filter((group) => group.pages.length > 0),
  })).filter((section) => section.groups.length > 0)
  const open = (id: string) => {
    setCurrent(id)
    setMenuOpen(false)
  }
  return (
    <DocsLayout
      sections={sections}
      current={current}
      currentTitle={PAGES[index].title}
      onSelect={open}
      query={query}
      onQuery={setQuery}
      searchLabel="Chercher dans les titres"
      emptyText="Aucune page ne correspond."
      menuOpen={menuOpen}
      onMenuToggle={() => setMenuOpen(!menuOpen)}
      menuLabel="Sommaire"
      previous={PAGES[index - 1]}
      next={PAGES[index + 1]}
    >
      <Markdown source={`# ${PAGES[index].title}\n\nLe texte de la page.`} onLink={open} />
    </DocsLayout>
  )
}

const meta: Meta<typeof DocsLayout> = {
  title: 'Documentation/DocsLayout',
  component: DocsLayout,
  parameters: prose({ fr, en }),
}

export default meta

export const DocsStory: StoryObj<typeof DocsLayout> = {
  name: 'Documentation',
  parameters: source(docsCode),
  render: () => <Docs />,
}
