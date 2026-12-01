import { SectionTitle, Toggle } from '@house/ui'
import {
  DETAIL_CLASS,
  EMPTY_TEXT,
  ERROR_CLASS,
  GROUP_CLASS,
  INTRO_CLASS,
  INTRO_TEXT,
  LIST_CLASS,
  LOADING_TEXT,
  NAME_CLASS,
  OFF_TEXT,
  ON_TEXT,
  ROW_CLASS,
  SECTION_CLASS,
  TEXT_CLASS,
  TITLE_TEXT,
  TOGGLE_BOX_CLASS,
} from './constants'
import type { AutomationsUIProps } from './types'

const AutomationsUI = ({ groups, busy, error, onToggle }: AutomationsUIProps) => (
  <section className={SECTION_CLASS}>
    <div>
      <SectionTitle text={TITLE_TEXT} />
      <p className={INTRO_CLASS}>{INTRO_TEXT}</p>
      {error ? <p className={ERROR_CLASS}>{error}</p> : null}
    </div>
    {groups === null ? <p className={INTRO_CLASS}>{LOADING_TEXT}</p> : null}
    {groups !== null && groups.length === 0 ? <p className={INTRO_CLASS}>{EMPTY_TEXT}</p> : null}
    {groups?.map((group) => (
      <div key={group.id} className={GROUP_CLASS}>
        <SectionTitle text={group.title} />
        <ul className={LIST_CLASS}>
          {group.rows.map((row) => (
            <li key={row.id} className={ROW_CLASS}>
              <div className={TEXT_CLASS}>
                <span className={NAME_CLASS}>{row.name}</span>
                {row.detail ? <span className={DETAIL_CLASS}>{row.detail}</span> : null}
              </div>
              <div className={TOGGLE_BOX_CLASS}>
                <Toggle label={row.name} checked={row.on} disabled={busy.has(row.id)} onText={ON_TEXT} offText={OFF_TEXT} onChange={(on) => onToggle(row.id, on)} small />
              </div>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </section>
)

export default AutomationsUI
