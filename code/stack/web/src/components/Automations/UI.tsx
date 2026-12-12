import { Button, SectionTitle, Tabs, Toggle } from '@house/ui'
import {
  ACTIVE_STEP_CLASS,
  DETAIL_CLASS,
  EMPTY_TEXT,
  ERROR_CLASS,
  GROUP_CLASS,
  INTRO_CLASS,
  LIST_CLASS,
  LOADING_TEXT,
  NAME_CLASS,
  OFF_TEXT,
  ON_TEXT,
  ROW_CLASS,
  SECTION_CLASS,
  STEP_CLASS,
  STEPS_CLASS,
  TEXT_CLASS,
  TITLE_TEXT,
  TOGGLE_BOX_CLASS,
} from './constants'
import type { AutomationsUIProps } from './types'

const AutomationsUI = ({ groups, busy, error, onToggle }: AutomationsUIProps) => (
  <section className={SECTION_CLASS}>
    <div>
      <SectionTitle text={TITLE_TEXT} />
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
                {row.steps ? (
                  <ul className={STEPS_CLASS}>
                    {row.steps.map((step) => (
                      <li key={step.text} className={step.active ? ACTIVE_STEP_CLASS : STEP_CLASS} aria-current={step.active || undefined}>
                        {step.text}
                      </li>
                    ))}
                  </ul>
                ) : null}
                {row.note ? <span className={DETAIL_CLASS}>{row.note}</span> : null}
              </div>
              <div className={TOGGLE_BOX_CLASS}>
                {row.choice ? (
                  <Tabs
                    block
                    tiny
                    label={row.name}
                    options={row.choice.options}
                    value={row.choice.value}
                    disabled={busy.has(row.id)}
                    onChange={(value) => {
                      if (value !== row.choice?.value) onToggle(row.id, value !== 'off', value === 'off' ? undefined : value === 'siren')
                    }}
                  />
                ) : row.button ? (
                  <Button variant={row.on ? 'active' : 'default'} disabled={busy.has(row.id)} onClick={() => onToggle(row.id, !row.on)}>
                    {row.button}
                  </Button>
                ) : (
                  <Toggle label={row.name} checked={row.on} disabled={busy.has(row.id)} onText={ON_TEXT} offText={OFF_TEXT} onChange={(on) => onToggle(row.id, on)} small />
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    ))}
  </section>
)

export default AutomationsUI
