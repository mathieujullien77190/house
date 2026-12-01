import type { Meta, StoryObj } from '@storybook/react-vite'
import { Markdown } from '../../../src'
import { boxed } from '../../decorators'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './Markdown.en.md?raw'
import fr from './Markdown.fr.md?raw'
import pageCode from './Page.source.md?raw'

const PAGE = [
  '# Le direct',
  '',
  'Le direct passe par **go2rtc**, qui ouvre *une seule* connexion par caméra. Voir aussi [la frise](#webapp-camera).',
  '',
  '## Ce qu’il faut savoir',
  '',
  '- 4K ou léger : bouton `L / 4K`',
  '- une image par seconde au moins',
  '  - jusqu’à 25 dans les réglages',
  '',
  '| Port | Service |',
  '|---|---|',
  '| 8080 | WebApp |',
  '| 8081 | House Sync |',
  '',
  '> go2rtc n’est jamais ouvert au réseau : seul House API le joint.',
  '',
  '```',
  'docker compose restart go2rtc',
  '```',
  '',
  '{{schema:exemple}}',
].join('\n')

const meta: Meta<typeof Markdown> = {
  title: 'Documentation/Markdown',
  component: Markdown,
  decorators: [boxed],
  parameters: prose({ fr, en }),
}

export default meta

export const Page: StoryObj<typeof Markdown> = {
  name: 'Une page',
  parameters: source(pageCode),
  args: {
    source: PAGE,
    schemas: { exemple: <div className="rounded-lg border border-dashed border-line p-4 text-center text-muted">un schéma posé par le parent</div> },
  },
}
