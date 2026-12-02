import { FIELD_LABEL, INPUT_CLASS, MAX_LENGTH, PLACEHOLDER } from './constants'
import type { ClipNameUIProps } from './types'

const ClipNameUI = ({ value, onChange, onFinish, onCancel }: ClipNameUIProps) => (
  <input
    type="text"
    className={INPUT_CLASS}
    aria-label={FIELD_LABEL}
    placeholder={PLACEHOLDER}
    maxLength={MAX_LENGTH}
    value={value}
    onChange={(event) => onChange(event.target.value)}
    onBlur={onFinish}
    onKeyDown={(event) => {
      if (event.key === 'Enter') onFinish()
      if (event.key === 'Escape') onCancel()
    }}
  />
)

export default ClipNameUI
