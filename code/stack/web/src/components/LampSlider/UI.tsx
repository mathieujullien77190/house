import { BOX_CLASS, SLIDER_CLASS, SLIDER_LABEL, VALUE_CLASS } from './constants'
import type { LampSliderUIProps } from './types'

const UI = ({ percent, onDraft, onCommit }: LampSliderUIProps) => (
  <div className={BOX_CLASS} onPointerDown={(event) => event.stopPropagation()}>
    <input
      type="range"
      min={1}
      max={100}
      value={percent}
      aria-label={SLIDER_LABEL}
      title={SLIDER_LABEL}
      className={SLIDER_CLASS}
      onChange={(event) => onDraft(Number(event.target.value))}
      onPointerUp={(event) => onCommit(Number(event.currentTarget.value))}
      onKeyUp={(event) => onCommit(Number(event.currentTarget.value))}
    />
    <span className={VALUE_CLASS}>{percent} %</span>
  </div>
)

export default UI
