import { SIGNAL_BARS, signalLevel } from '@/lib/wifiSignal'
import { BAR_CLASS, BAR_HEIGHTS, BARS_CLASS, DIM_CLASS, LEVEL_LABELS, LIT_CLASS, UNIT, VALUE_CLASS, WRAP_CLASS } from './constants'
import { titleOf } from './helpers'
import type { SignalBarsProps } from './types'

/** Le signal WiFi d'un appareil : trois barres de hauteur croissante (vertes, orange ou rouge selon le niveau, grises inconnu) et la valeur en dBm. */
const SignalBars = ({ dbm, band }: SignalBarsProps) => {
  const level = signalLevel(dbm)
  const lit = SIGNAL_BARS[level]
  return (
    <span className={WRAP_CLASS} title={titleOf(dbm, band)}>
      <span className={BARS_CLASS} role="img" aria-label={LEVEL_LABELS[level]}>
        {BAR_HEIGHTS.map((height, index) => (
          <span key={height} className={`${BAR_CLASS} ${height} ${index < lit ? LIT_CLASS[level] : DIM_CLASS}`} />
        ))}
      </span>
      {level === 'unknown' ? null : <span className={VALUE_CLASS}>{`${dbm} ${UNIT}`}</span>}
    </span>
  )
}

export default SignalBars
