import { Button, Notice, SectionTitle, Toggle } from '@house/ui'
import {
  BUTTONS_CLASS,
  ERROR_CLASS,
  GROUP_CLASS,
  INTRO_CLASS,
  LIST_CLASS,
  LOADING_TEXT,
  NOT_CONFIGURED_TEXT,
  OFF_TEXT,
  ON_TEXT,
  ROW_CLASS,
  SECTION_CLASS,
  SLOTS_TITLE,
  STOP_TEXT,
  TEST_TEXT,
  TIME_CLASS,
  TOGGLE_BOX_CLASS,
} from './constants'
import { countText, rowsOf } from './helpers'
import type { AlarmsUIProps } from './types'

const AlarmsUI = ({ state, error, busy, onSlotOn, onRing, onStop }: AlarmsUIProps) => (
  <section className={SECTION_CLASS}>
    {error ? <p className={ERROR_CLASS}>{error}</p> : null}
    {state === null ? <p className={INTRO_CLASS}>{LOADING_TEXT}</p> : null}
    {state !== null ? (
      <>
        {!state.configured ? <Notice text={NOT_CONFIGURED_TEXT} /> : null}
        <div className={BUTTONS_CLASS}>
          <Button variant={state.ringing === null ? 'default' : 'active'} disabled={busy || !state.configured} onClick={onRing}>
            {TEST_TEXT}
          </Button>
          <Button variant="danger" disabled={state.ringing === null} onClick={onStop}>
            {STOP_TEXT}
          </Button>
        </div>
        <div className={GROUP_CLASS}>
          <SectionTitle text={SLOTS_TITLE} />
          <p className={INTRO_CLASS}>{countText(Object.keys(state.slots).length)}</p>
          <ul className={LIST_CLASS}>
            {rowsOf(state).map((row) => (
              <li key={row.time} className={ROW_CLASS}>
                <span className={TIME_CLASS}>{row.time}</span>
                <div className={TOGGLE_BOX_CLASS}>
                  <Toggle label={`Alarme de ${row.time}`} checked={row.on} onText={ON_TEXT} offText={OFF_TEXT} onChange={(on) => onSlotOn(row.time, on)} small />
                </div>
              </li>
            ))}
          </ul>
        </div>
      </>
    ) : null}
  </section>
)

export default AlarmsUI
