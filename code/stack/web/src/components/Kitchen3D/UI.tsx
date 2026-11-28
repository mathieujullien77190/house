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
  LIGHT_LABEL,
  LIGHT_OPTIONS,
  MATRIX_LABEL,
  NO_WEBGL_TEXT,
  PHONE_IMAGE_CLASS,
  PHONE_MATRIX_ID,
  PHONE_MATRIX_LABEL,
  PHONE_VIEWS,
  PHONE_VIEWS_LABEL,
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
  /** Téléphone : la scène ne se montre qu'en vue Matrix, à côté d'images (`PHONE_VIEWS`). */
  phone: boolean
  /** L'onglet des vues du téléphone qui est choisi (`PHONE_MATRIX_ID`, ou l'identifiant d'une image). */
  phoneView: string
  onPhoneView: (id: string) => void
  /** L'image de la vue choisie sur téléphone ; rien en vue Matrix (la scène est alors montrée). */
  phoneImage?: { image: string; label: string }
  light: LightMode
  onLight: (mode: LightMode) => void
  matrixOn: boolean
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

/** La vue 3D de Home, sans logique : le titre, les boutons de la vue et de la lumière, la scène (ou l'image d'une vue du téléphone), et le texte des paramètres de la vue avec ses deux outils. */
const Kitchen3DUI = ({
  supported,
  phone,
  phoneView,
  onPhoneView,
  phoneImage,
  light,
  onLight,
  matrixOn,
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
        {phone ? (
          <div className={BUTTONS_CLASS}>
            <Tabs
              compact
              label={PHONE_VIEWS_LABEL}
              options={[{ id: PHONE_MATRIX_ID, label: PHONE_MATRIX_LABEL }, ...PHONE_VIEWS.map((view) => ({ id: view.id, label: view.label }))]}
              value={phoneView}
              onChange={onPhoneView}
            />
          </div>
        ) : null}
        <div className={BUTTONS_CLASS}>
          <Button onClick={onTop}>{TOP_LABEL}</Button>
          <Button onClick={onReset}>{RESET_LABEL}</Button>
          {phone ? null : <Button onClick={onMatrix}>{matrixOn ? MATRIX_LABEL.off : MATRIX_LABEL.on}</Button>}
          <span className={HINT_CLASS}>{LAMPS_ON_TEXT(lit, lamps)}</span>
        </div>
        <div className={BUTTONS_CLASS}>
          <Tabs compact label={LIGHT_LABEL} options={LIGHT_OPTIONS} value={light} onChange={onLight} />
        </div>
        {phoneImage ? <img className={PHONE_IMAGE_CLASS} src={phoneImage.image} alt={`${phoneImage.label} de la maison en 3D`} /> : null}
        <div ref={hostRef} className={phoneImage ? `${HOST_CLASS} hidden` : HOST_CLASS} style={{ height: VIEW_HEIGHT }} role="img" aria-label={ARIA_LABEL} />
        <p className={HINT_CLASS}>{HINT}</p>
        <pre ref={readoutRef} className={READOUT_CLASS} />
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
      </div>
    )}
  </section>
)

export default Kitchen3DUI
