import { stateText } from './helpers'
import IntrusionAlertUI from './UI'
import type { IntrusionAlertProps } from './types'

/** Le bloc « Alerte d'intrusion » des réglages : depuis quand le fond est rouge, et le bouton qui le remet à zéro (WebApp et cette page). */
const IntrusionAlert = ({ since, onReset }: IntrusionAlertProps) => <IntrusionAlertUI text={stateText(since)} resettable={since !== null} onReset={onReset} />

export default IntrusionAlert
