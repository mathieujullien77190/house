```tsx
import { ArchDiagram, type ArchView } from '@house/ui'

const view: ArchView = {
  id: 'live',
  label: 'Le direct',
  ariaLabel: 'Une caméra envoie son flux à go2rtc, relayé par House API',
  viewBox: '0 0 760 300',
  panels: [{ id: 'docker', x: 250, y: 20, w: 490, h: 170, tone: 'warm', title: 'Docker · mini PC' }],
  boxes: [{ id: 'go2rtc', x: 280, y: 70, w: 150, h: 70, tone: 'plain', title: 'go2rtc', lines: ['partage le flux'] }],
  arrows: [{ id: 'rtsp', d: 'M190 105 H278', live: true }],
  labels: [{ id: 'rtsp', x: 234, y: 96, text: 'RTSP', anchor: 'middle', live: true }],
}

<ArchDiagram view={view} />
```
