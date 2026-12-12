import { NONE_TEXT } from './constants'

/** La phrase d'état : depuis quand le fond est rouge, ou « aucune intrusion ». */
export const stateText = (since: number | null): string => (since === null ? NONE_TEXT : `Intrusion le ${new Date(since * 1000).toLocaleString('fr-FR')} : le fond est rouge.`)
