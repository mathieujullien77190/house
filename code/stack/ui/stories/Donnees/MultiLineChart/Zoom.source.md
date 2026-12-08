```tsx
import { MultiLineChart } from '@house/ui'

<MultiLineChart
  label="Puissance du chauffage"
  unit="W"
  series={series}
  startLabel={period === 'day' ? '−24 h' : '−7 j'}
  endLabel="maintenant"
  emptyText="Pas encore de mesure"
  zoomable
  zoomKey={period}
  pickable
/>
```
