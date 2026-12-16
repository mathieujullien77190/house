import { ALERT_CLASS, BOX_CLASS, LIST_CLASS, NOTE_CLASS, ROW_CLASS, STATE_CLASS, SUMMARY_CLASS } from './constants'
import type { UIProps } from './types'

const UI = ({ summary, note, rows, alerting }: UIProps) => (
  <details className={BOX_CLASS} open>
    <summary className={`${SUMMARY_CLASS} ${alerting ? ALERT_CLASS : ''}`}>{summary}</summary>
    {note ? <p className={NOTE_CLASS}>{note}</p> : null}
    <ul className={LIST_CLASS}>
      {rows.map((row) => (
        <li key={row.id} className={ROW_CLASS}>
          <span className={row.alert ? ALERT_CLASS : undefined}>{row.name}</span>
          <span className={`${STATE_CLASS} ${row.alert ? ALERT_CLASS : ''}`}>{row.state}</span>
        </li>
      ))}
    </ul>
  </details>
)

export default UI
