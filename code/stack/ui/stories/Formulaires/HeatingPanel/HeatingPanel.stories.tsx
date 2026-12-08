import { useState } from 'react'
import type { Meta, StoryObj } from '@storybook/react-vite'
import { HeatingPanel } from '../../../src'
import { boxed } from '../../decorators'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './HeatingPanel.en.md?raw'
import fr from './HeatingPanel.fr.md?raw'
import formCode from './Form.source.md?raw'
import modesCode from './Modes.source.md?raw'

const Demo = () => {
  const [enabled, setEnabled] = useState(true)
  const [threshold, setThreshold] = useState('3')
  const [price, setPrice] = useState('0,1589')
  return (
    <HeatingPanel
      enabledLabel="Activer la règle"
      enabled={enabled}
      onEnabledChange={setEnabled}
      fields={[
        { id: 'threshold', label: 'Température (°C)', value: threshold, kind: 'number', onChange: setThreshold },
        { id: 'price', label: 'Prix du kWh heures creuses (€ TTC)', value: price, kind: 'decimal', onChange: setPrice },
        { id: 'start', label: 'Début des heures creuses', value: '23:10', kind: 'time', onChange: () => undefined },
      ]}
      saveLabel="Enregistrer"
      saving={false}
      onSave={() => undefined}
    />
  )
}

/** Les modes de la règle : coupée, la règle réglée, le maintien par chauffes courtes. */

const MODES = [
  { id: 'off', label: 'Rien' },
  { id: 'rule', label: 'Règle' },
  { id: 'beta', label: 'Bêta' },
]

const MODE_HINTS: Record<string, string> = {
  off: 'Le chauffage ne s’allume pas tout seul.',
  rule: 'Sous le seuil, une chauffe de la durée réglée, puis le délai.',
  beta: 'Sous le seuil, des chauffes courtes et rapprochées.',
}

/** Le mode est au parent : la story le tient ici. */
const ModesDemo = () => {
  const [mode, setMode] = useState('rule')
  const [threshold, setThreshold] = useState('3')
  return (
    <HeatingPanel
      enabledLabel="Activer la règle"
      enabled={mode !== 'off'}
      onEnabledChange={() => undefined}
      modes={{ label: 'Chauffage automatique', options: MODES, value: mode, onChange: setMode, hint: MODE_HINTS[mode] }}
      fields={[{ id: 'threshold', label: 'Température (°C)', value: threshold, kind: 'number', onChange: setThreshold }]}
      saveLabel="Enregistrer"
      saving={false}
      onSave={() => undefined}
    />
  )
}

const meta: Meta<typeof HeatingPanel> = {
  title: 'Formulaires/HeatingPanel',
  component: HeatingPanel,
  decorators: [boxed],
  parameters: prose({ fr, en }),
}

export default meta

export const Formulaire: StoryObj<typeof HeatingPanel> = {
  parameters: source(formCode),
  render: () => <Demo />,
}

export const Modes: StoryObj<typeof HeatingPanel> = {
  parameters: source(modesCode),
  render: () => <ModesDemo />,
}
