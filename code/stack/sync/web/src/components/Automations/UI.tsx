import { Collapsible, Notice } from '@house/ui'
import { CODE_CLASS, COUNT_TEXT, HEAD_CLASS, INTRO_TEXT, META_CLASS, NAME_CLASS, ROW_CLASS, SOURCE_LABEL, STATE_CLASS, WHAT_CLASS, WHEN_LABEL, WRAP_CLASS } from './constants'
import type { AutomationsUIProps } from './types'

const AutomationsUI = ({ groups }: AutomationsUIProps) => (
  <>
    <Notice text={INTRO_TEXT} />
    {groups.map((group) => (
      <Collapsible key={group.service} title={group.title} detail={`${group.detail} · ${COUNT_TEXT(group.rows.length)}`}>
        <ul className={WRAP_CLASS}>
          {group.rows.map((row) => (
            <li key={row.id} className={ROW_CLASS}>
              <div className={HEAD_CLASS}>
                <span className={NAME_CLASS}>{row.name}</span>
                {row.state ? <span className={STATE_CLASS}>{row.state}</span> : null}
              </div>
              <span className={WHAT_CLASS}>{row.what}</span>
              <span className={META_CLASS}>{`${WHEN_LABEL} : ${row.when}`}</span>
              <span className={CODE_CLASS}>{`${SOURCE_LABEL} : ${row.source}`}</span>
            </li>
          ))}
        </ul>
      </Collapsible>
    ))}
  </>
)

export default AutomationsUI
