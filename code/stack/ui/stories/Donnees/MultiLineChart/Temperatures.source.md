```tsx
import { MultiLineChart } from '@house/ui'

<MultiLineChart
  label="Températures des dernières 24 heures"
  unit="°C"
  series={[
    { id: 'outside', label: 'Dehors', tone: 'accent', points: [{ x: 1796601600, y: 2 }, { x: 1796644800, y: 7 }, { x: 1796688000, y: 1 }] },
    { id: 'aviary', label: 'Volière', tone: 'orange', points: [{ x: 1796601600, y: 5 }, { x: 1796644800, y: 9 }, { x: 1796688000, y: 4 }] },
  ]}
  startLabel="−24 h"
  endLabel="maintenant"
  emptyText="Pas encore de mesure"
/>
```
