import { SectionTitle, ToggleField } from '@house/ui'
import { BOX_CLASS, TITLE } from './constants'
import type { CameraSpotlightsUIProps } from './types'

/** Les projecteurs des caméras : un interrupteur par caméra, comme une lampe. */
const CameraSpotlightsUI = ({ rows, onChange }: CameraSpotlightsUIProps) => (
  <section className={BOX_CLASS}>
    <SectionTitle text={TITLE} />
    {rows.map((row) => (
      <ToggleField key={row.camera} label={row.label} checked={row.on} disabled={row.disabled} onChange={(on) => onChange(row.camera, on)} />
    ))}
  </section>
)

export default CameraSpotlightsUI
