import type { RefObject } from 'react'
import {
  ARIA_LABEL,
  HOST_CLASS,
  ICONS,
  INTRO_CLASS,
  OPEN_TAG_CLASS,
  OPEN_TAGS_CLASS,
  FIELDS_LABEL,
  LEGEND_LABEL,
  LINK_OPTIONS,
  LINKS_LABEL,
  PROJECTS_LABEL,
  DEVICES_LABEL,
  LIGHT_LABEL,
  LIGHT_OPTIONS,
  MATRIX_LABEL,
  NO_WEBGL_TEXT,
  RESET_LABEL,
  TOOL_CLASS,
  TOOL_OFF_CLASS,
  TOOL_ON_CLASS,
  TOOL_TEXT_CLASS,
  TOOLS_CLASS,
  VIEW_WRAP_CLASS,
  TITLE,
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
  /** Les appareils connectés (domotique) sont montrés. */
  devicesOn: boolean
  onDevices: () => void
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
  /** Les noms des ouvertures ouvertes, en étiquettes en haut à gauche. */
  openNames: string[]
  /** Où la scène est dessinée. */
  hostRef: RefObject<HTMLDivElement | null>
}

/** Un bouton icône de la scène : son nom en `aria-label` et en infobulle ; `on` : enfoncé / actif ; `text` : le choix en cours, écrit à côté de l'icône. */
const Tool = ({ icon, label, onClick, on, text }: { icon: string; label: string; onClick: () => void; on?: boolean; text?: string }) => (
  <button type="button" className={`${TOOL_CLASS} ${on ? TOOL_ON_CLASS : TOOL_OFF_CLASS}`} onClick={onClick} aria-label={label} title={label} aria-pressed={on === undefined ? undefined : on}>
    {icon}
    {text ? <span className={TOOL_TEXT_CLASS}>{text}</span> : null}
  </button>
)

/** L'option qui suit celle-ci dans la liste (la première après la dernière). */
const nextOf = <T extends { id: string }>(options: T[], id: string): T => options[(options.findIndex((option) => option.id === id) + 1) % options.length]

/** La vue 3D de Home, sans logique : le titre et la scène, avec ses boutons icônes posés dedans (vue, légende, projets, champ des caméras, liaisons, lumière, réinitialiser). */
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
  devicesOn,
  onDevices,
  legendOn,
  onLegend,
  onMatrix,
  onReset,
  openNames,
  hostRef,
}: House3DUIProps) => {
  const linkChoice = LINK_OPTIONS.find((option) => option.id === links) ?? LINK_OPTIONS[0]
  const lightChoice = LIGHT_OPTIONS.find((option) => option.id === light) ?? LIGHT_OPTIONS[0]
  return (
    <section aria-label={TITLE}>
      {!supported ? (
        <p className={INTRO_CLASS}>{NO_WEBGL_TEXT}</p>
      ) : (
        <div>
          <div className={VIEW_WRAP_CLASS}>
            <div ref={hostRef} className={HOST_CLASS} style={{ height: VIEW_HEIGHT }} role="img" aria-label={ARIA_LABEL} />
            {openNames.length > 0 ? (
              <ul className={OPEN_TAGS_CLASS} aria-label="Ouvert">
                {openNames.map((name) => (
                  <li key={name} className={OPEN_TAG_CLASS}>
                    {name}
                  </li>
                ))}
              </ul>
            ) : null}
            <div className={TOOLS_CLASS}>
              <Tool icon={ICONS.matrix} label={matrixOn ? MATRIX_LABEL.off : MATRIX_LABEL.on} onClick={onMatrix} on={matrixOn} />
              <Tool icon={ICONS.projects} label={PROJECTS_LABEL} onClick={onProjects} on={projectsOn} />
              <Tool icon={ICONS.devices} label={DEVICES_LABEL} onClick={onDevices} on={devicesOn} />
              {matrixOn ? <Tool icon={ICONS.fields} label={FIELDS_LABEL} onClick={onFields} on={fieldsOn} /> : null}
              {matrixOn ? null : <Tool icon={ICONS.legend} label={LEGEND_LABEL} onClick={onLegend} on={legendOn} />}
              {matrixOn ? <Tool icon={ICONS.links} label={`${LINKS_LABEL} : ${linkChoice.label}`} onClick={() => onLinks(nextOf(LINK_OPTIONS, links).id)} on={links !== 'none'} text={links === 'none' ? undefined : linkChoice.label} /> : null}
              <Tool icon={light === 'now' ? ICONS.now : ICONS.day} label={`${LIGHT_LABEL} : ${lightChoice.label}`} onClick={() => onLight(nextOf(LIGHT_OPTIONS, light).id)} on={light === 'now'} />
              <Tool icon={ICONS.reset} label={RESET_LABEL} onClick={onReset} />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

export default House3DUI
