import { RiLightbulbFill } from 'react-icons/ri'
import { LuHeater } from 'react-icons/lu'
import { ValueChips } from '@house/ui'
import MapIcon from '@/components/MapIcon'
import LampSlider from '@/components/LampSlider'
import IndicatorHint from '@/components/IndicatorHint'
import { EYES_CHIP, EYES_HINT, MOTION_CHIP, MOTION_HINT, MOVING_CLASS, MOVING_TEXT, RAIN_CHIP, RAIN_HINT, ROW_CLASS, SYMBOL_CLASS } from './constants'
import { lampColor, lampHint, lampLabel, plugHint, plugLabel, spotlightColor, spotlightHint, temperatureHint } from './helpers'
import type { CameraIndicatorsProps } from './types'

/** Ce qui se pose sur la vidéo d'une caméra : ses températures, le rond de sa lampe (le même que sur la carte : fond blanc, bordure noire, ampoule orange allumée, grise éteinte, rouge injoignable) et le dessin du mode pluie (🌧️ pluie, ☔ pluie forte, quand la météo le dit et que le mode est allumé dans House Sync) et le rond de son chauffage (le même que sur la carte, avec sa pastille verte allumé, rouge éteint). */
const CameraIndicators = ({ temperatures, lamp, plug, spotlight = null, onLamp, onBrightness, onPlug, onSpotlight, rain = 'off', eyes = false, motion = false, moving = false }: CameraIndicatorsProps) => (
  <div className={ROW_CLASS}>
    {rain === 'off' ? null : (
      <IndicatorHint text={RAIN_HINT[rain]}>
        <span className={SYMBOL_CLASS}>{RAIN_CHIP[rain]}</span>
      </IndicatorHint>
    )}
    {moving ? <span className={MOVING_CLASS}>{MOVING_TEXT}</span> : null}
    {motion ? (
      <IndicatorHint text={MOTION_HINT}>
        <span className={SYMBOL_CLASS}>{MOTION_CHIP}</span>
      </IndicatorHint>
    ) : null}
    {eyes ? (
      <IndicatorHint text={EYES_HINT}>
        <span className={SYMBOL_CLASS}>{EYES_CHIP}</span>
      </IndicatorHint>
    ) : null}
    {temperatures.length > 0 ? (
      <IndicatorHint text={temperatureHint(temperatures)}>
        <ValueChips values={temperatures} />
      </IndicatorHint>
    ) : null}
    {lamp ? (
      <IndicatorHint text={lampHint(lamp)} onClick={onLamp}>
        <MapIcon label={lampLabel(lamp)} color={lampColor(lamp)}>
          <RiLightbulbFill aria-hidden="true" />
        </MapIcon>
      </IndicatorHint>
    ) : null}
    {lamp?.reachable && onBrightness ? <LampSlider lamp={lamp} onBrightness={onBrightness} /> : null}
    {spotlight ? (
      <IndicatorHint text={spotlightHint(spotlight)} onClick={onSpotlight}>
        <MapIcon label={spotlightHint(spotlight)} color={spotlightColor(spotlight)}>
          <RiLightbulbFill aria-hidden="true" />
        </MapIcon>
      </IndicatorHint>
    ) : null}
    {plug ? (
      <IndicatorHint text={plugHint(plug)} onClick={onPlug}>
        <MapIcon label={plugLabel(plug)} dot={plug.on ? 'var(--color-green)' : 'var(--color-danger)'}>
          <LuHeater aria-hidden="true" />
        </MapIcon>
      </IndicatorHint>
    ) : null}
  </div>
)

export default CameraIndicators
