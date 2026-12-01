```tsx
import { WiringDiagram, type WiringView } from '@house/ui'

const view: WiringView = {
  id: 'servo',
  ariaLabel: 'Une carte ESP32 reliée à un servo',
  viewBox: '0 0 640 260',
  parts: [
    { id: 'board', x: 40, y: 30, w: 200, h: 190, tone: 'board', title: 'ESP32-S3 CAM' },
    { id: 'servo', x: 420, y: 70, w: 170, h: 100, tone: 'device', title: 'Servo MF90' },
  ],
  pins: [
    { id: 'gpio1', x: 240, y: 100, label: 'GPIO 1', color: 'orange', side: 'left' },
    { id: 'sig', x: 420, y: 100, label: 'signal', color: 'orange', side: 'right' },
  ],
  wires: [{ id: 'sig', points: '240,100 420,100', color: 'orange', label: 'GPIO 1 → signal' }],
}

<WiringDiagram view={view} />
```
