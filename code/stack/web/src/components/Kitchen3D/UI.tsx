import type { ChangeEvent, RefObject } from 'react'
import { Button, Tabs } from '@house/ui'
import {
  ARIA_LABEL,
  BUTTONS_CLASS,
  HINT,
  HINT_CLASS,
  HOST_CLASS,
  INTRO_CLASS,
  LAMPS_ON_TEXT,
  LEGEND_LABEL,
  LIGHT_LABEL,
  LIGHT_OPTIONS,
  MATRIX_LABEL,
  NO_WEBGL_TEXT,
  READOUT_CLASS,
  READOUT_COPIED_LABEL,
  READOUT_COPY_LABEL,
  READOUT_GO_LABEL,
  READOUT_GO_PLACEHOLDER,
  READOUT_INPUT_CLASS,
  RESET_LABEL,
  TITLE,
  TITLE_CLASS,
  TOP_LABEL,
  VIEW_HEIGHT,
} from './constants'
import type { LightMode } from './types'

export interface Kitchen3DUIProps {
  /** Le navigateur sait dessiner en WebGL ; sinon, seul un message est montré. */
  supported: boolean
  /** Téléphone : la scène ne se montre qu'en vue Matrix, sans les paramètres de la vue. */
  phone: boolean
  light: LightMode
  onLight: (mode: LightMode) => void
  matrixOn: boolean
  /** La légende des plantes : montrée ou non ; son bouton n'est là qu'en vue normale. */
  legendOn: boolean
  onLegend: () => void
  onMatrix: () => void
  onTop: () => void
  onReset: () => void
  /** Le nombre de lampes allumées et joignables, et celui des lampes de la scène. */
  lit: number
  lamps: number
  /** Où la scène est dessinée, et où le moteur écrit les paramètres de la vue. */
  hostRef: RefObject<HTMLDivElement | null>
  readoutRef: RefObject<HTMLPreElement | null>
  copied: boolean
  onCopy: () => void
  goText: string
  goBad: boolean
  onGoText: (text: string) => void
  onGo: () => void
}

/** La vue 3D de Home, sans logique : le titre, les boutons de la vue et de la lumière, la scène, et (hors téléphone) le texte des paramètres de la vue avec ses deux outils. */
const Kitchen3DUI = ({
  supported,
  phone,
  light,
  onLight,
  matrixOn,
  legendOn,
  onLegend,
  onMatrix,
  onTop,
  onReset,
  lit,
  lamps,
  hostRef,
  readoutRef,
  copied,
  onCopy,
  goText,
  goBad,
  onGoText,
  onGo,
}: Kitchen3DUIProps) => (
  <section>
    <h2 className={TITLE_CLASS}>{TITLE}</h2>
    {!supported ? (
      <p className={INTRO_CLASS}>{NO_WEBGL_TEXT}</p>
    ) : (
      <div>
        <div className={BUTTONS_CLASS}>
          <Button onClick={onTop}>{TOP_LABEL}</Button>
          <Button onClick={onReset}>{RESET_LABEL}</Button>
          {phone ? null : <Button onClick={onMatrix}>{matrixOn ? MATRIX_LABEL.off : MATRIX_LABEL.on}</Button>}
          {phone || matrixOn ? null : (
            <Button onClick={onLegend} variant={legendOn ? 'active' : undefined} aria-pressed={legendOn}>
              {LEGEND_LABEL}
            </Button>
          )}
          <span className={HINT_CLASS}>{LAMPS_ON_TEXT(lit, lamps)}</span>
        </div>
        <div className={BUTTONS_CLASS}>
          <Tabs compact label={LIGHT_LABEL} options={LIGHT_OPTIONS} value={light} onChange={onLight} />
        </div>
        <div ref={hostRef} className={HOST_CLASS} style={{ height: VIEW_HEIGHT }} role="img" aria-label={ARIA_LABEL} />
        <p className={HINT_CLASS}>{HINT}</p>
        <pre ref={readoutRef} className={phone ? `${READOUT_CLASS} hidden` : READOUT_CLASS} />
        {phone ? null : (
          <div className={BUTTONS_CLASS}>
            <Button onClick={onCopy}>{copied ? READOUT_COPIED_LABEL : READOUT_COPY_LABEL}</Button>
            <textarea
              id="kitchen-view-go"
              className={READOUT_INPUT_CLASS}
              rows={2}
              value={goText}
              placeholder={READOUT_GO_PLACEHOLDER}
              aria-invalid={goBad}
              onChange={(event: ChangeEvent<HTMLTextAreaElement>) => onGoText(event.target.value)}
            />
            <Button onClick={onGo}>{READOUT_GO_LABEL}</Button>
          </div>
        )}
      </div>
    )}
  </section>
)

export default Kitchen3DUI
