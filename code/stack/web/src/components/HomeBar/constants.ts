export const POLL_MS = 30_000
export const POLL_EVENTS_MS = 5000
export const READ_WARNINGS_TEXT = 'Warnings lus'
export const LIGHTS_OFF_TEXT = 'Éteindre toutes les lumières'
export const LEAVE_TEXT = 'Je pars'
export const BACK_TEXT = 'Je reviens'
export const STATE_PRESENT_TEXT = 'État : présent'
export const STATE_AWAY_TEXT = 'État : absent'
export const STATE_VACATION_TEXT = 'État : vacances'
export const ERROR_TEXT = 'L’ordre n’a pas pu être envoyé.'
export const NO_LIGHT_TEXT = 'Aucune lumière allumée (hors volière).'
/** « 3 lumières éteintes » ; `failed` : celles qui n'ont pas répondu. */
export const OFF_RESULT_TEXT = (off: number, failed: number): string =>
  `${off} lumière${off > 1 ? 's' : ''} éteinte${off > 1 ? 's' : ''}${failed > 0 ? `, ${failed} sans réponse` : ''}.`
export const INTRUSION_TEXT = 'Intrusion'
export const INTRUSION_CONFIRM_TEXT = 'Confirmer : alarme et lumières ?'
export const INTRUSION_STOP_TEXT = 'Arrêter l’intrusion'
export const INTRUSION_CANCEL_TEXT = 'Annuler'
export const INTRUSION_RESULT_TEXT = (lights: number, alarm: boolean | null): string =>
  `${alarm === false ? 'Alarme muette (enceinte injoignable)' : alarm ? 'Alarme en route' : 'Alarme en cours de lancement'}, ${lights} lampe${lights > 1 ? 's' : ''} allumée${lights > 1 ? 's' : ''}.`
export const BAR_CLASS = 'mb-3 flex flex-wrap items-center gap-2'
export const STATE_CLASS = 'rounded-full border px-3 py-1 text-[0.85rem]'
export const STATE_ON_CLASS = 'border-accent bg-accent text-white'
export const STATE_OFF_CLASS = 'border-line bg-card text-muted'
export const MESSAGE_CLASS = 'text-[0.85rem] text-muted'
