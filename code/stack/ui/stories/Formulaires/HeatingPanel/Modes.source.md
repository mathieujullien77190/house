```tsx
import { HeatingPanel } from '@house/ui'

<HeatingPanel
  enabledLabel="Activer la règle"
  enabled={mode !== 'off'}
  onEnabledChange={() => undefined}
  modes={{
    label: 'Chauffage automatique',
    options: [
      { id: 'off', label: 'Rien' },
      { id: 'rule', label: 'Règle' },
      { id: 'beta', label: 'Bêta' },
    ],
    value: mode,
    onChange: setMode,
    hint: 'Sous le seuil, une chauffe de la durée réglée, puis le délai.',
  }}
  fields={[{ id: 'threshold', label: 'Température (°C)', value: '3', kind: 'number', onChange: setThreshold }]}
  saveLabel="Enregistrer"
  saving={false}
  onSave={save}
/>
```
