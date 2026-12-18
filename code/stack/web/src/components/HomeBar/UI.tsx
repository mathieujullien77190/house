import { Button } from '@house/ui'
import {
  BACK_TEXT,
  BAR_CLASS,
  INTRUSION_CANCEL_TEXT,
  INTRUSION_CONFIRM_TEXT,
  INTRUSION_STOP_TEXT,
  INTRUSION_TEXT,
  LEAVE_TEXT,
  LIGHTS_OFF_TEXT,
  MESSAGE_CLASS,
  READ_WARNINGS_TEXT,
  STATE_CLASS,
  STATE_OFF_CLASS,
  STATE_ON_CLASS,
  STATE_AWAY_TEXT,
  STATE_PRESENT_TEXT,
  STATE_VACATION_TEXT,
} from './constants'
import type { HomeBarUIProps } from './types'

/** La barre au-dessus de la vue 3D : éteindre toutes les lumières (sauf la volière), « Je pars » / « Je reviens », l'état de la maison (vacances, absent ou présent) et le bouton Intrusion (alarme et lampes allumées, avec confirmation). */
const HomeBarUI = ({ absence, vacation, intrusion, confirming, busy, message, warnings, onReadWarnings, onLightsOff, onAbsence, onIntrusion, onIntrusionCancel }: HomeBarUIProps) => (
  <div className={BAR_CLASS}>
    <Button disabled={busy} onClick={onLightsOff}>
      {LIGHTS_OFF_TEXT}
    </Button>
    {warnings > 0 ? (
      <Button disabled={busy} onClick={onReadWarnings}>
        {READ_WARNINGS_TEXT} ({warnings})
      </Button>
    ) : null}
    {absence ? (
      <Button disabled={busy} variant={absence.away ? 'active' : 'default'} onClick={onAbsence}>
        {absence.away ? BACK_TEXT : LEAVE_TEXT}
      </Button>
    ) : null}
    {absence || vacation ? (
      <span className={`${STATE_CLASS} ${vacation?.enabled || absence?.away ? STATE_ON_CLASS : STATE_OFF_CLASS}`} role="status">
        {vacation?.enabled ? STATE_VACATION_TEXT : absence?.away ? STATE_AWAY_TEXT : STATE_PRESENT_TEXT}
      </span>
    ) : null}
    <Button disabled={busy} variant="danger" onClick={onIntrusion}>
      {intrusion?.active ? INTRUSION_STOP_TEXT : confirming ? INTRUSION_CONFIRM_TEXT : INTRUSION_TEXT}
    </Button>
    {confirming && !intrusion?.active ? <Button onClick={onIntrusionCancel}>{INTRUSION_CANCEL_TEXT}</Button> : null}
    {message ? <span className={MESSAGE_CLASS}>{message}</span> : null}
  </div>
)

export default HomeBarUI
