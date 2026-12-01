import type { Meta, StoryObj } from '@storybook/react-vite'
import { WiringDiagram, type WiringView } from '../../../src'
import { boxed } from '../../decorators'
import { prose } from '../../i18n'
import { source } from '../../source'
import en from './WiringDiagram.en.md?raw'
import fr from './WiringDiagram.fr.md?raw'
import servoCode from './Servo.source.md?raw'

const SERVO: WiringView = {
  id: 'story-servo',
  ariaLabel: 'Une carte ESP32 reliée à un servo : signal sur GPIO 1, 5 V et masse',
  viewBox: '0 0 640 260',
  parts: [
    { id: 'board', x: 40, y: 30, w: 200, h: 190, tone: 'board', title: 'ESP32-S3 CAM', lines: ['USB-C · 5 V'] },
    { id: 'servo', x: 420, y: 70, w: 170, h: 100, tone: 'device', title: 'Servo MF90', lines: ['orange · rouge · marron'] },
  ],
  pins: [
    { id: 'gpio1', x: 240, y: 100, label: 'GPIO 1', color: 'orange', side: 'left' },
    { id: '5v', x: 240, y: 140, label: '5V', color: 'red', side: 'left' },
    { id: 'gnd', x: 240, y: 180, label: 'GND', color: 'brown', side: 'left' },
    { id: 'sig', x: 420, y: 100, label: 'signal', color: 'orange', side: 'right' },
    { id: 'plus', x: 420, y: 120, label: '+', color: 'red', side: 'right' },
    { id: 'minus', x: 420, y: 140, label: '−', color: 'brown', side: 'right' },
  ],
  wires: [
    { id: 'sig', points: '240,100 420,100', color: 'orange', label: 'GPIO 1 → signal' },
    { id: 'plus', points: '240,140 330,140 330,120 420,120', color: 'red', label: '5V → +' },
    { id: 'minus', points: '240,180 350,180 350,140 420,140', color: 'brown', label: 'GND → −' },
  ],
  notes: [{ id: 'note', x: 40, y: 245, text: 'Jamais le fil rouge sur 3V3 : le 5 V vient du chargeur.' }],
}

const meta: Meta<typeof WiringDiagram> = {
  title: 'Documentation/WiringDiagram',
  component: WiringDiagram,
  decorators: [boxed],
  parameters: prose({ fr, en }),
}

export default meta

export const Servo: StoryObj<typeof WiringDiagram> = {
  name: 'Un servo',
  parameters: source(servoCode),
  args: { view: SERVO },
}
