import type { IconType } from 'react-icons'
import { DEVICE_ICON_RULES, NAME_CATEGORIES, TYPE_CATEGORIES, TYPE_ICONS, UNKNOWN_TYPE_ICON, type DeviceCategory } from './constants'
import type { DeviceIconProps } from './types'

/** L'icône d'un appareil : d'après son nom ou son fabricant (pont Hue, ESP32, mini PC, clim), sinon d'après son type sur la box. */
export const iconOf = (device: DeviceIconProps['device']): IconType =>
  DEVICE_ICON_RULES.find(({ pattern }) => pattern.test(`${device.vendor ?? ''} ${device.name}`))?.icon ??
  (device.type ? (TYPE_ICONS[device.type] ?? UNKNOWN_TYPE_ICON) : UNKNOWN_TYPE_ICON)

/** La famille d'un appareil (onglet Box) : d'après son nom ou son fabricant, sinon d'après son type sur la box ; « Autres » sinon. */
export const categoryOf = (device: DeviceIconProps['device']): DeviceCategory =>
  NAME_CATEGORIES.find(({ pattern }) => pattern.test(`${device.vendor ?? ''} ${device.name}`))?.category ?? (device.type ? (TYPE_CATEGORIES[device.type] ?? 'Autres') : 'Autres')
