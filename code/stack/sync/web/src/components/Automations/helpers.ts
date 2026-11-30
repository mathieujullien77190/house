import type { CameraSetting } from '@/components/SettingsSection'
import { nextRunText } from '@/components/SunsetLights'
import { AUTOMATIONS, CLIP_MODE_TEXT, NOW_PREFIX, OFF_EVERYWHERE, ON_PREFIX, RAIN_LEVEL_TEXT, SEPARATOR, SERVICES, SUNSET_NEXT, SUNSET_OFF, SUNSET_ON } from './constants'
import type { Automation, AutomationGroup, LiveKey, LiveSources } from './types'

/** « Activé : a, b » pour les caméras qui ont l'option, sinon « Coupé partout ». */
const onList = (cameras: CameraSetting[], on: (setting: CameraSetting) => boolean): string => {
  const names = cameras.filter(on).map((setting) => setting.camera)
  return names.length ? `${ON_PREFIX}${names.join(', ')}` : OFF_EVERYWHERE
}

/** Une valeur par caméra : « a : x · b : y ». */
const perCamera = (cameras: CameraSetting[], value: (setting: CameraSetting) => string): string => cameras.map((setting) => `${setting.camera} : ${value(setting)}`).join(SEPARATOR)

type ActingLevel = keyof typeof RAIN_LEVEL_TEXT

/** Le mode activé, plus les caméras où il agit en ce moment (`rain_now` parmi `levels`). */
const withNow = (cameras: CameraSetting[], on: (setting: CameraSetting) => boolean, levels: readonly ActingLevel[]): string => {
  const now = cameras.flatMap((setting) => {
    const level = levels.find((candidate) => candidate === setting.rain_now)
    return level ? [`${setting.camera} (${RAIN_LEVEL_TEXT[level]})`] : []
  })
  return now.length ? `${onList(cameras, on)}${SEPARATOR}${NOW_PREFIX}${now.join(', ')}` : onList(cameras, on)
}

/** L'état d'une automatisation d'après les réglages lus ; null si la source manque (lecture ratée) ou s'il n'y a pas de caméra. */
export const liveText = (key: LiveKey, sources: LiveSources): string | null => {
  if (key === 'sunset') {
    const sunset = sources.sunset
    if (!sunset) return null
    const next = nextRunText(sunset.next_run)
    return sunset.enabled ? (next ? `${SUNSET_ON}${SEPARATOR}${SUNSET_NEXT}${next}` : SUNSET_ON) : SUNSET_OFF
  }
  const cameras = sources.cameras
  if (!cameras || cameras.length === 0) return null
  switch (key) {
    case 'clips':
      return perCamera(cameras, (setting) => CLIP_MODE_TEXT[setting.clips_mode])
    case 'sensitivity':
      return perCamera(cameras, (setting) => `${setting.motion_sensitivity}/5, ${setting.motion_min_seconds} s`)
    case 'link':
      return onList(cameras, (setting) => setting.link_mode === 'on')
    case 'eyes':
      return onList(cameras, (setting) => setting.eyes_mode === 'on')
    case 'fps':
      return perCamera(cameras, (setting) => `${setting.live_fps}/${setting.light_fps} i/s`)
    case 'snapshots':
      return perCamera(cameras, (setting) => `${setting.snapshot_seconds} s`)
    case 'rain':
      return withNow(cameras, (setting) => setting.rain_mode === 'on', ['rain', 'heavy'])
    case 'fog':
      return withNow(cameras, (setting) => setting.fog_mode === 'on', ['fog'])
    case 'wind':
      return withNow(cameras, (setting) => setting.wind_mode === 'on', ['wind'])
    case 'retention':
      return perCamera(cameras, (setting) => `${setting.clip_retention_days} j`)
    case 'labels':
      return onList(cameras, (setting) => setting.foliage_zones > 0 || setting.streak_zones > 0)
  }
}

/** Les groupes de la page, dans l'ordre de SERVICES, chaque automatisation avec son état du moment. */
export const buildGroups = (sources: LiveSources, automations: Automation[] = AUTOMATIONS): AutomationGroup[] =>
  SERVICES.map(({ service, title, detail }) => ({
    service,
    title,
    detail,
    rows: automations.filter((automation) => automation.service === service).map((automation) => ({ ...automation, state: automation.live ? liveText(automation.live, sources) : null })),
  })).filter((group) => group.rows.length > 0)
