import type { IconType } from 'react-icons'
import { BsRouter } from 'react-icons/bs'
import { HiOutlineVideoCamera } from 'react-icons/hi2'
import {
  LuCar,
  LuCircleHelp,
  LuGamepad2,
  LuHardDrive,
  LuLaptop,
  LuMonitor,
  LuNetwork,
  LuPhone,
  LuPrinter,
  LuRadioTower,
  LuServer,
  LuSmartphone,
  LuSpeaker,
  LuTablet,
  LuThermometer,
  LuTv,
  LuWatch,
} from 'react-icons/lu'
import { MdOutlineOutlet } from 'react-icons/md'
import { RiLightbulbFill } from 'react-icons/ri'
import { TbAirConditioning } from 'react-icons/tb'

/** Des appareils que le type de la box ne distingue pas : reconnus à leur nom ou à leur fabricant (le premier qui correspond gagne). Les mêmes icônes que sur le plan de la maison. */
export const DEVICE_ICON_RULES: { pattern: RegExp; icon: IconType }[] = [
  { pattern: /philips|signify|\bhue\b|pont-hue/i, icon: RiLightbulbFill },
  { pattern: /esp32|espressif/i, icon: LuRadioTower },
  { pattern: /pc-mini|mini-?pc/i, icon: LuServer },
  { pattern: /\bclim\b|^clim-|\bpac\b/i, icon: TbAirConditioning },
  { pattern: /\bplayer\b/i, icon: LuTv },
]

/** Le type d'appareil de la box (`host_type`) : l'icône du plan quand il y en a une (caméra, clim, routeur). */
export const TYPE_ICONS: Record<string, IconType> = {
  ip_camera: HiOutlineVideoCamera,
  // Une prise connectée (les Tapo P110, type « Prise » choisi dans la box) : une prise murale, pas une fiche.
  outlet: MdOutlineOutlet,
  thermostat: LuThermometer,
  workstation: LuMonitor,
  laptop: LuLaptop,
  smartphone: LuSmartphone,
  tablet: LuTablet,
  watch: LuWatch,
  television: LuTv,
  multimedia_device: LuSpeaker,
  vg_console: LuGamepad2,
  printer: LuPrinter,
  nas: LuHardDrive,
  ip_phone: LuPhone,
  car: LuCar,
  networking_device: LuNetwork,
  freebox_player: LuTv,
  freebox_pop: BsRouter,
  freebox_crystal: BsRouter,
  freebox_delta: BsRouter,
  freebox_hd: BsRouter,
  freebox_mini: BsRouter,
}
export const UNKNOWN_TYPE_ICON: IconType = LuCircleHelp

export const ICON_CLASS = 'size-5 shrink-0 text-fg'

/** Les familles du matériel (onglet Box : les appareils rangés par type), dans l'ordre d'affichage. */
export const DEVICE_CATEGORIES = ['Réseau', 'Caméras', 'Lumières', 'Clims', 'Prises', 'Modules ESP32', 'Domotique', 'Ordinateurs', 'Téléphones et tablettes', 'TV et multimédia', 'Autres'] as const
export type DeviceCategory = (typeof DEVICE_CATEGORIES)[number]
/** La famille d'après le nom ou le fabricant (les mêmes règles que les icônes), puis d'après le type de la box. */
export const NAME_CATEGORIES: { pattern: RegExp; category: DeviceCategory }[] = [
  { pattern: /philips|signify|\bhue\b|pont-hue/i, category: 'Lumières' },
  { pattern: /esp32|espressif/i, category: 'Modules ESP32' },
  { pattern: /pc-mini|mini-?pc/i, category: 'Ordinateurs' },
  { pattern: /\bclim\b|^clim-|\bpac\b/i, category: 'Clims' },
  { pattern: /\bplayer\b/i, category: 'TV et multimédia' },
]
export const TYPE_CATEGORIES: Record<string, DeviceCategory> = {
  ip_camera: 'Caméras',
  outlet: 'Prises',
  thermostat: 'Domotique',
  workstation: 'Ordinateurs',
  laptop: 'Ordinateurs',
  nas: 'Ordinateurs',
  smartphone: 'Téléphones et tablettes',
  tablet: 'Téléphones et tablettes',
  watch: 'Téléphones et tablettes',
  ip_phone: 'Téléphones et tablettes',
  television: 'TV et multimédia',
  multimedia_device: 'TV et multimédia',
  vg_console: 'TV et multimédia',
  freebox_player: 'TV et multimédia',
  networking_device: 'Réseau',
  freebox_pop: 'Réseau',
  freebox_crystal: 'Réseau',
  freebox_delta: 'Réseau',
  freebox_hd: 'Réseau',
  freebox_mini: 'Réseau',
}
