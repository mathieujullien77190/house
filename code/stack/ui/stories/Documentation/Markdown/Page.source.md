```tsx
import { Markdown } from '@house/ui'

<Markdown
  source={page}
  schemas={{ 'arch-materiel': <ArchDiagram view={HARDWARE} /> }}
  onLink={(id) => setPage(id)}
/>
```
