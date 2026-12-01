import type { Meta, StoryObj } from '@storybook/react-vite'
import { ArchDiagram, type ArchView } from '../../../src'
import { boxed } from '../../decorators'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './ArchDiagram.en.md?raw'
import fr from './ArchDiagram.fr.md?raw'
import liveCode from './Live.source.md?raw'

const LIVE: ArchView = {
  id: 'story-live',
  label: 'Le direct',
  ariaLabel: 'Une caméra envoie son flux RTSP à go2rtc, qui le relaie en MJPEG à House API ; la base SQLite garde les événements',
  viewBox: '0 0 760 300',
  panels: [
    { id: 'cams', x: 20, y: 20, w: 190, h: 170, tone: 'panel', title: 'Caméras' },
    { id: 'docker', x: 250, y: 20, w: 490, h: 170, tone: 'warm', title: 'Docker · mini PC' },
  ],
  boxes: [
    { id: 'cam', x: 40, y: 70, w: 150, h: 70, tone: 'plain', title: 'voliere-exterieur', lines: ['Reolink RLC-810A', 'PoE · port 3'] },
    { id: 'go2rtc', x: 280, y: 70, w: 150, h: 70, tone: 'plain', title: 'go2rtc', lines: ['partage le flux'] },
    { id: 'api', x: 560, y: 70, w: 160, h: 70, tone: 'green', title: 'House API', lines: ['stream · frame'] },
  ],
  arrows: [
    { id: 'rtsp', d: 'M190 105 H278', live: true },
    { id: 'mjpeg', d: 'M430 105 H558', live: true, both: true },
    { id: 'db', d: 'M640 142 V204', dashed: true },
  ],
  labels: [
    { id: 'rtsp', x: 234, y: 96, text: 'RTSP', anchor: 'middle', live: true },
    { id: 'mjpeg', x: 494, y: 96, text: 'MJPEG', anchor: 'middle', live: true },
    { id: 'note', x: 20, y: 280, text: 'go2rtc n’est jamais publié : seul House API le joint.', note: true },
  ],
  disks: [{ id: 'sqlite', cx: 640, cy: 228, title: 'SQLite', lines: ['événements'] }],
}

const meta: Meta<typeof ArchDiagram> = {
  title: 'Documentation/ArchDiagram',
  component: ArchDiagram,
  decorators: [boxed],
  parameters: prose({ fr, en }),
}

export default meta

export const Live: StoryObj<typeof ArchDiagram> = {
  name: 'Le direct',
  parameters: source(liveCode),
  args: { view: LIVE },
}
