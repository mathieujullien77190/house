import type { RefObject } from 'react'
import { Button, Tabs } from '@house/ui'
import {
  ARIA_LABEL,
  BUTTONS_CLASS,
  HINT,
  HINT_CLASS,
  HOST_CLASS,
  INTRO_CLASS,
  LAMPS_ON_TEXT,
  FIELDS_LABEL,
  LEGEND_LABEL,
  LINK_OPTIONS,
  LINKS_LABEL,
  PROJECTS_LABEL,
  LIGHT_LABEL,
  LIGHT_OPTIONS,
  MATRIX_LABEL,
  NO_WEBGL_TEXT,
  RESET_BUTTON_CLASS,
  RESET_ICON,
  RESET_LABEL,
  VIEW_WRAP_CLASS,
  TITLE,
  TITLE_CLASS,
  VIEW_HEIGHT,
} from './constants'
import type { LinkGroup } from './constants'
import type { LightMode } from './types'

export interface House3DUIProps {
  /** Le navigateur sait dessiner en WebGL ; sinon, seul un message est montré. */
  supported: boolean
  light: LightMode
  onLight: (mode: LightMode) => void
  matrixOn: boolean
  /** Le champ de vision des caméras est montré (vue Matrix seulement). */
  /** Les projets (ce qui n'existe pas encore) sont montrés. */
  projectsOn: boolean
  onProjects: () => void
  /** Les liaisons montrées (vue Matrix). */
  links: LinkGroup
  onLinks: (group: LinkGroup) => void
  fieldsOn: boolean
  onFields: () => void
  /** La légende des plantes : montrée ou non ; son bouton n'est là qu'en vue normale. */
  legendOn: boolean
  onLegend: () => void
  onMatrix: () => void
  onReset: () => void
  /** Le nombre de lampes allumées et joignables, et celui des lampes de la scène. */
  lit: number
  lamps: number
  /** Où la scène est dessinée. */
  hostRef: RefObject<HTMLDivElement | null>
}

/** La vue 3D de Home, sans logique : le titre, les boutons de la vue et de la lumière et la scène. */
const House3DUI = ({
  supported,
  light,
  onLight,
  matrixOn,
  links,
  onLinks,
  fieldsOn,
  onFields,
  projectsOn,
  onProjects,
  legendOn,
  onLegend,
  onMatrix,
  onReset,
  lit,
  lamps,
  hostRef,
}: House3DUIProps) => (
  <section>
    <h2 className={TITLE_CLASS}>{TITLE}</h2>
    {!supported ? (
      <p className={INTRO_CLASS}>{NO_WEBGL_TEXT}</p>
    ) : (
      <div>
        <div className={BUTTONS_CLASS}>
          <Button onClick={onMatrix}>{matrixOn ? MATRIX_LABEL.off : MATRIX_LABEL.on}</Button>
          <Button onClick={onProjects} variant={projectsOn ? 'active' : undefined} aria-pressed={projectsOn}>
            {PROJECTS_LABEL}
          </Button>
          {matrixOn ? (
            <Button onClick={onFields} variant={fieldsOn ? 'active' : undefined} aria-pressed={fieldsOn}>
              {FIELDS_LABEL}
            </Button>
          ) : null}
          {matrixOn ? null : (
            <Button onClick={onLegend} variant={legendOn ? 'active' : undefined} aria-pressed={legendOn}>
              {LEGEND_LABEL}
            </Button>
          )}
          {matrixOn ? <Tabs label={LINKS_LABEL} options={LINK_OPTIONS} value={links} onChange={onLinks} compact /> : null}
          <span className={HINT_CLASS}>{LAMPS_ON_TEXT(lit, lamps)}</span>
        </div>
        <div className={BUTTONS_CLASS}>
          <Tabs compact label={LIGHT_LABEL} options={LIGHT_OPTIONS} value={light} onChange={onLight} />
        </div>
        <div className={VIEW_WRAP_CLASS}>
          <div ref={hostRef} className={HOST_CLASS} style={{ height: VIEW_HEIGHT }} role="img" aria-label={ARIA_LABEL} />
          <button type="button" className={RESET_BUTTON_CLASS} onClick={onReset} aria-label={RESET_LABEL} title={RESET_LABEL}>
            {RESET_ICON}
          </button>
        </div>
        <p className={HINT_CLASS}>{HINT}</p>
      </div>
    )}
  </section>
)

export default House3DUI
