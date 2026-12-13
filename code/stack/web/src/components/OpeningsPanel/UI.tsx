import { ALERT_CLASS, BOX_CLASS, BUTTON_CLASS, CANCEL_LABEL, LIST_CLASS, NOTE_CLASS, PAIR_LABEL, ROW_CLASS, STATE_CLASS, SUMMARY_CLASS } from './constants'
import type { UIProps } from './types'

const UI = ({ summary, note, rows, pairing, alerting, onPair, onCancel }: UIProps) => (
  <details className={BOX_CLASS}>
    <summary className={`${SUMMARY_CLASS} ${alerting ? ALERT_CLASS : ''}`}>{summary}</summary>
    {note ? <p className={NOTE_CLASS}>{note}</p> : null}
    <ul className={LIST_CLASS}>
      {rows.map((row) => (
        <li key={row.id} className={ROW_CLASS}>
          <span className={row.alert ? ALERT_CLASS : undefined}>{row.name}</span>
          <span className={`${STATE_CLASS} ${row.alert ? ALERT_CLASS : ''}`}>{row.state}</span>
          {row.paired ? null : (
            <button type="button" className={BUTTON_CLASS} onClick={pairing === row.id ? onCancel : () => onPair(row.id)} aria-label={`${pairing === row.id ? CANCEL_LABEL : PAIR_LABEL} : ${row.name}`}>
              {pairing === row.id ? CANCEL_LABEL : PAIR_LABEL}
            </button>
          )}
        </li>
      ))}
    </ul>
  </details>
)

export default UI
