import { LEVEL_LABELS, UNIT } from './constants'
import { signalLevel } from '@/lib/wifiSignal'

/** L'infobulle : le niveau, la valeur et la bande quand elles sont connues. */
export const titleOf = (dbm: number | null | undefined, band?: string | null): string => {
  const level = signalLevel(dbm)
  return [LEVEL_LABELS[level], level === 'unknown' ? null : `${dbm} ${UNIT}`, band ?? null].filter(Boolean).join(' · ')
}
