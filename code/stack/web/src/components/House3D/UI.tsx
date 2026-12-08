import type { RefObject } from 'react'
import { Button, Tabs } from '@house/ui'
import {
  ARIA_LABEL,
  CABLE_ADD_LABEL,
  CABLE_DELETE_LABEL,
  CABLE_DONE_LABEL,
  CABLE_EDIT_LABEL,
  CABLE_FOCUS_LABEL,
  CABLE_UNDO_LABEL,
  CABLE_MOVES,
  CABLES_COUNT_TEXT,
  CABLES_HINT,
  CABLES_LABEL,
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
  RESET_LABEL,
  TITLE,
  TITLE_CLASS,
  TOP_LABEL,
  VIEW_HEIGHT,
} from './constants'
import type { CableDirection, LinkGroup } from './constants'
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
  onTop: () => void
  onReset: () => void
  /** Le nombre de lampes allumées et joignables, et celui des lampes de la scène. */
  lit: number
  lamps: number
  /** Le mode édition des câbles est proposé (pas sur téléphone ; les câbles gardés se voient partout), allumé ou non, avec un câble en cours de dessin ou non. */
  canEdit: boolean
  editing: boolean
  drawing: boolean
  /** Les identifiants des câbles gardés, dans l'ordre : un bouton chacun reprend le câble pour l'allonger ou le raccourcir. */
  cableIds: string[]
  onEditCable: (id: string) => void
  onEdit: () => void
  onAddCable: () => void
  onMoveCable: (direction: CableDirection) => void
  onUndoCable: () => void
  onDeleteCable: () => void
  onFocusCable: () => void
  onFinishCable: () => void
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
  onTop,
  onReset,
  lit,
  lamps,
  canEdit,
  editing,
  drawing,
  cableIds,
  onEditCable,
  onEdit,
  onAddCable,
  onMoveCable,
  onUndoCable,
  onDeleteCable,
  onFocusCable,
  onFinishCable,
  hostRef,
}: House3DUIProps) => (
  <section>
    <h2 className={TITLE_CLASS}>{TITLE}</h2>
    {!supported ? (
      <p className={INTRO_CLASS}>{NO_WEBGL_TEXT}</p>
    ) : (
      <div>
        <div className={BUTTONS_CLASS}>
          <Button onClick={onTop}>{TOP_LABEL}</Button>
          <Button onClick={onReset}>{RESET_LABEL}</Button>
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
          {canEdit ? (
            <Button onClick={onEdit} variant={editing ? 'active' : undefined} aria-pressed={editing}>
              {CABLES_LABEL}
            </Button>
          ) : null}
          {matrixOn ? <Tabs label={LINKS_LABEL} options={LINK_OPTIONS} value={links} onChange={onLinks} compact /> : null}
          <span className={HINT_CLASS}>{LAMPS_ON_TEXT(lit, lamps)}</span>
        </div>
        {canEdit && editing ? (
          <div className={BUTTONS_CLASS}>
            {drawing ? (
              <>
                {CABLE_MOVES.map((move) => (
                  <Button key={move.id} onClick={() => onMoveCable(move.id)}>
                    {move.label}
                  </Button>
                ))}
                <Button onClick={onUndoCable}>{CABLE_UNDO_LABEL}</Button>
                <Button onClick={onFocusCable}>{CABLE_FOCUS_LABEL}</Button>
                <Button onClick={onDeleteCable}>{CABLE_DELETE_LABEL}</Button>
                <Button variant="active" onClick={onFinishCable}>
                  {CABLE_DONE_LABEL}
                </Button>
              </>
            ) : (
              <>
                <Button onClick={onAddCable}>{CABLE_ADD_LABEL}</Button>
                <span className={HINT_CLASS}>{CABLES_COUNT_TEXT(cableIds.length)}</span>
                {cableIds.map((id, index) => (
                  <Button key={id} onClick={() => onEditCable(id)}>
                    {CABLE_EDIT_LABEL(index + 1)}
                  </Button>
                ))}
              </>
            )}
          </div>
        ) : null}
        <div className={BUTTONS_CLASS}>
          <Tabs compact label={LIGHT_LABEL} options={LIGHT_OPTIONS} value={light} onChange={onLight} />
        </div>
        <div ref={hostRef} className={HOST_CLASS} style={{ height: VIEW_HEIGHT }} role="img" aria-label={ARIA_LABEL} />
        <p className={HINT_CLASS}>{canEdit && editing ? CABLES_HINT : HINT}</p>
      </div>
    )}
  </section>
)

export default House3DUI
