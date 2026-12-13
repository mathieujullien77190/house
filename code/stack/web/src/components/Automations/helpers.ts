import type { NightClubState, WifiGuardState, CarAbsenceState, AbsenceState, FridgeState, AntiTheftState, MotionIntrusionState, AcOutdoorRule, AcSchedule, ClaudeAutomations, HeatingStatus, HueAutomation, ShuttersState, VacationState } from '@/types'
import {
  ALERTS_DETAIL,
  ALERTS_NAME,
  WIFI_GUARD_DETAIL,
  WIFI_GUARD_NAME,
  EMPTY_CLIPS_DETAIL,
  SCAN_DETAIL,
  SCAN_NAME,
  EMPTY_CLIPS_NAME,
  ANTI_THEFT_DETAIL,
  ANTI_THEFT_NAME,
  NIGHT_CLUB_DETAIL,
  NIGHT_CLUB_NAME,
  MOTION_INTRUSION_CHOICES,
  MOTION_INTRUSION_DETAIL,
  MOTION_INTRUSION_NAME,
  ABSENCE_AWAY_DETAIL,
  CAR_DETAIL,
  CAR_NAME,
  ABSENCE_BACK_TEXT,
  ABSENCE_HOME_DETAIL,
  ABSENCE_LEAVE_TEXT,
  ABSENCE_NAME,
  FRIDGE_DETAIL,
  FRIDGE_NAME,
  GROUP_TITLES,
  VACATION_DETAIL,
  VACATION_NAME,
  HEATING_NAME,
  OUTDOOR_DISABLED_TEXT,
  OUTDOOR_NAME,
  OUTDOOR_NOTE,
  OUTDOOR_PENDING_TEXT,
  OUTDOOR_STEPS,
  OUTDOOR_UNKNOWN_TEXT,
  RECAPS_DETAIL,
  RECAPS_NAME,
  SHUTTER_CLOSE_TEXT,
  SHUTTER_OPEN_TEXT,
} from './constants'
import type { AutomationGroup } from './types'

/** Ce que l'onglet a lu ; null : la source n'a pas répondu (son groupe n'est pas montré). */
export interface AutomationSources {
  vacation: VacationState | null
  nightClub?: NightClubState | null
  antiTheft: AntiTheftState | null
  wifiGuard: WifiGuardState | null
  motionIntrusion: MotionIntrusionState | null
  fridge: FridgeState | null
  absence: AbsenceState | null
  carAbsence: CarAbsenceState | null
  hue: HueAutomation[] | null
  ac: AcSchedule | null
  acOutdoor: AcOutdoorRule | null
  heating: HeatingStatus | null
  shutters: ShuttersState | null
  claude: ClaudeAutomations | null
}

/** « chambre-invite » → « Chambre invite » : le nom d'une clim tiré de son identifiant. */
export const unitName = (id: string): string => {
  const text = id.replace(/-/g, ' ')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** « 08:00 » → « 8 h », « 10:30 » → « 10 h 30 ». */
export const hourText = (time: string): string => {
  const [hours, minutes] = time.split(':')
  return `${Number(hours)} h${minutes === '00' ? '' : ` ${minutes}`}`
}

/** « Dehors : 3 °C · palier actif : entre 0 et 5 °C. » */
export const outdoorStatus = (rule: AcOutdoorRule): string => {
  if (rule.outsideTemp === null) return OUTDOOR_UNKNOWN_TEXT
  const step = OUTDOOR_STEPS.find((item) => item.id === rule.step)
  const state = !rule.enabled ? OUTDOOR_DISABLED_TEXT : step ? `palier actif : ${step.range.charAt(0).toLowerCase()}${step.range.slice(1)}` : OUTDOOR_PENDING_TEXT
  return `Dehors : ${String(rule.outsideTemp).replace('.', ',')} °C · ${state}.`
}

const outdoorRow = (rule: AcOutdoorRule) => ({
  id: 'acOutdoor',
  name: OUTDOOR_NAME,
  detail: outdoorStatus(rule),
  on: rule.enabled,
  steps: OUTDOOR_STEPS.map((step) => ({ text: `${step.range} : ${step.action}`, active: rule.enabled && step.id === rule.step })),
  note: OUTDOOR_NOTE,
})

/** Les groupes de l'onglet, dans l'ordre : absence, vacances, lumières, clim, chauffage, volets, Claude ; un groupe vide ou illisible n'est pas montré. */
export const groupsOf = (sources: AutomationSources): AutomationGroup[] => {
  const groups: AutomationGroup[] = [
    { id: 'wifi', title: GROUP_TITLES.wifi, rows: sources.wifiGuard ? [{ id: 'wifiGuard', name: WIFI_GUARD_NAME, detail: WIFI_GUARD_DETAIL, on: sources.wifiGuard.enabled }] : [] },
    {
      id: 'absence',
      title: GROUP_TITLES.absence,
      rows: [
        ...(sources.absence
          ? [
              {
                id: 'absence',
                name: ABSENCE_NAME,
                detail: sources.absence.away ? ABSENCE_AWAY_DETAIL : ABSENCE_HOME_DETAIL,
                on: sources.absence.away,
                button: sources.absence.away ? ABSENCE_BACK_TEXT : ABSENCE_LEAVE_TEXT,
              },
            ]
          : []),
        ...(sources.carAbsence ? [{ id: 'carAbsence', name: CAR_NAME, detail: CAR_DETAIL(sources.carAbsence.parked), on: sources.carAbsence.enabled }] : []),
        ...(sources.motionIntrusion ? [{ id: 'motionIntrusion', name: MOTION_INTRUSION_NAME, detail: MOTION_INTRUSION_DETAIL, on: sources.motionIntrusion.enabled, choice: { options: MOTION_INTRUSION_CHOICES, value: !sources.motionIntrusion.enabled ? 'off' : sources.motionIntrusion.siren ? 'siren' : 'silent' } }] : []),
      ],
    },
    {
      id: 'vacation',
      title: GROUP_TITLES.vacation,
      rows: [
        ...(sources.vacation ? [{ id: 'vacation', name: VACATION_NAME, detail: VACATION_DETAIL, on: sources.vacation.enabled }] : []),
        ...(sources.antiTheft ? [{ id: 'antiTheft', name: ANTI_THEFT_NAME, detail: ANTI_THEFT_DETAIL, on: sources.antiTheft.enabled }] : []),
        ...(sources.fridge ? [{ id: 'fridge', name: FRIDGE_NAME, detail: FRIDGE_DETAIL, on: sources.fridge.on }] : []),
      ],
    },
    {
      id: 'lights',
      title: GROUP_TITLES.lights,
      rows: [
        ...(sources.nightClub ? [{ id: 'nightClub', name: NIGHT_CLUB_NAME, detail: NIGHT_CLUB_DETAIL, on: sources.nightClub.enabled }] : []),
        ...(sources.hue ?? []).map((rule) => ({ id: `hue:${rule.id}`, name: rule.name, detail: rule.lines.join(' · '), on: rule.enabled })),
      ],
    },
    {
      id: 'ac',
      title: GROUP_TITLES.ac,
      rows: [
        ...(sources.ac
          ? [
              {
                id: 'ac',
                name: sources.ac.units.map(unitName).join(', '),
                detail: `Allumées à ${hourText(sources.ac.on)}, éteintes à ${hourText(sources.ac.off)}, avec leur dernier réglage.`,
                on: sources.ac.enabled,
              },
            ]
          : []),
        ...(sources.acOutdoor ? [outdoorRow(sources.acOutdoor)] : []),
      ],
    },
    {
      id: 'heating',
      title: GROUP_TITLES.heating,
      rows: sources.heating
        ? [
            {
              id: 'heating',
              name: HEATING_NAME,
              detail: `Sous ${String(sources.heating.thresholdC).replace('.', ',')} °C : ${sources.heating.minutes} min de chauffage, au plus une fois toutes les ${sources.heating.cooldownMinutes} min.`,
              on: sources.heating.enabled,
            },
          ]
        : [],
    },
    {
      id: 'shutters',
      title: GROUP_TITLES.shutters,
      rows: (sources.shutters?.shutters ?? []).flatMap((shutter) =>
        shutter.auto
          ? [
              { id: `shutter:${shutter.id}:open`, name: shutter.name, detail: SHUTTER_OPEN_TEXT, on: shutter.auto.open },
              { id: `shutter:${shutter.id}:close`, name: shutter.name, detail: SHUTTER_CLOSE_TEXT, on: shutter.auto.close },
            ]
          : [],
      ),
    },
    {
      id: 'claude',
      title: GROUP_TITLES.claude,
      rows: sources.claude
        ? [
            { id: 'claude:scan', name: SCAN_NAME, detail: SCAN_DETAIL, on: sources.claude.scan },
            { id: 'claude:recaps', name: RECAPS_NAME, detail: RECAPS_DETAIL, on: sources.claude.recaps },
            { id: 'claude:alerts', name: ALERTS_NAME, detail: ALERTS_DETAIL, on: sources.claude.alerts },
            { id: 'claude:emptyClips', name: EMPTY_CLIPS_NAME, detail: EMPTY_CLIPS_DETAIL, on: sources.claude.emptyClips },
          ]
        : [],
    },
  ]
  return groups.filter((group) => group.rows.length > 0)
}

/** Les sources avec un interrupteur changé (affiché tout de suite, avant la réponse de l'API). */
export const withToggle = (sources: AutomationSources, id: string, on: boolean, siren?: boolean): AutomationSources => {
  const [kind, first, second] = id.split(':')
  if (kind === 'carAbsence') return { ...sources, carAbsence: sources.carAbsence && { ...sources.carAbsence, enabled: on } }
  if (kind === 'absence') return { ...sources, absence: sources.absence && { away: on, since: on ? sources.absence.since : null } }
  if (kind === 'fridge') return { ...sources, fridge: sources.fridge && { ...sources.fridge, on } }
  if (kind === 'wifiGuard') return { ...sources, wifiGuard: sources.wifiGuard && { enabled: on } }
  if (kind === 'nightClub') return { ...sources, nightClub: sources.nightClub && { enabled: on } }
  if (kind === 'antiTheft') return { ...sources, antiTheft: sources.antiTheft && { enabled: on } }
  if (kind === 'motionIntrusion') return { ...sources, motionIntrusion: sources.motionIntrusion && { enabled: on, siren: siren ?? sources.motionIntrusion.siren } }
  if (kind === 'vacation') return { ...sources, vacation: sources.vacation && { ...sources.vacation, enabled: on, since: on ? sources.vacation.since : null } }
  if (kind === 'hue') return { ...sources, hue: sources.hue?.map((rule) => (rule.id === first ? { ...rule, enabled: on } : rule)) ?? null }
  if (kind === 'ac') return { ...sources, ac: sources.ac && { ...sources.ac, enabled: on } }
  if (kind === 'acOutdoor') return { ...sources, acOutdoor: sources.acOutdoor && { ...sources.acOutdoor, enabled: on } }
  if (kind === 'heating') return { ...sources, heating: sources.heating && { ...sources.heating, enabled: on } }
  if (kind === 'shutter')
    return {
      ...sources,
      shutters: sources.shutters && {
        ...sources.shutters,
        shutters: sources.shutters.shutters.map((shutter) => (shutter.id === first && shutter.auto ? { ...shutter, auto: { ...shutter.auto, [second]: on } } : shutter)),
      },
    }
  return { ...sources, claude: sources.claude && { ...sources.claude, [first]: on } }
}
