import { Button } from '@house/ui'
import { HINT_CLASS, HINT_TEXT, RESET_TEXT, TEXT_CLASS, WRAP_CLASS } from './constants'
import type { IntrusionAlertUIProps } from './types'

const IntrusionAlertUI = ({ text, resettable, onReset }: IntrusionAlertUIProps) => (
  <div className={WRAP_CLASS}>
    <span className={TEXT_CLASS}>{text}</span>
    <div>
      <Button onClick={onReset} disabled={!resettable}>
        {RESET_TEXT}
      </Button>
    </div>
    <span className={HINT_CLASS}>{HINT_TEXT}</span>
  </div>
)

export default IntrusionAlertUI
