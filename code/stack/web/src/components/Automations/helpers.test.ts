import { describe, expect, it } from 'vitest'
import type { HeatingStatus, ShuttersState } from '@/types'
import { EMPTY_CLIPS_NAME, MOTION_INTRUSION_NAME, OUTDOOR_PENDING_TEXT, OUTDOOR_UNKNOWN_TEXT } from './constants'
import { groupsOf, hourText, outdoorStatus, unitName, withToggle, type AutomationSources } from './helpers'

const heating = { enabled: true, thresholdC: 3.5, minutes: 5, cooldownMinutes: 20 } as HeatingStatus
const shutters: ShuttersState = {
  mock: false,
  shutters: [
    { id: '1', name: 'Cuisine', lastCommand: null, lastAt: null, auto: { open: true, close: false } },
    { id: '2', name: 'Salon', lastCommand: null, lastAt: null, auto: null },
  ],
}
const sources: AutomationSources = {
  wifiGuard: null,
  carAbsence: null,
  absence: null,
  fridge: null,
  antiTheft: { enabled: false },
  motionIntrusion: { enabled: false, siren: true },
  vacation: { enabled: false, since: null },
  hue: [{ id: 'r1', name: 'Soir', enabled: true, kind: 'horaire', lines: ['18:00', 'salon'] }],
  ac: { enabled: true, units: ['chambre-invite'], on: '08:00', off: '10:30' },
  acOutdoor: { enabled: true, step: 'mild', outsideTemp: 7.5 },
  heating,
  shutters,
  claude: { recaps: true, alerts: false, emptyClips: true, scan: true },
}
const empty: AutomationSources = { wifiGuard: null, carAbsence: null, absence: null, fridge: null, antiTheft: null, motionIntrusion: null, vacation: null, hue: null, ac: null, acOutdoor: null, heating: null, shutters: null, claude: null }

describe('unitName, hourText', () => {
  it('un nom lisible et une heure courte', () => {
    expect(unitName('chambre-invite')).toBe('Chambre invite')
    expect(hourText('08:00')).toBe('8 h')
    expect(hourText('10:30')).toBe('10 h 30')
  })
})

describe('outdoorStatus', () => {
  it('le dehors et le palier actif ; en attente, coupée, ou dehors inconnu', () => {
    expect(outdoorStatus({ enabled: true, step: 'mild', outsideTemp: 7.5 })).toBe('Dehors : 7,5 °C · palier actif : de 5 à 15 °C.')
    expect(outdoorStatus({ enabled: true, step: null, outsideTemp: -1 })).toBe(`Dehors : -1 °C · ${OUTDOOR_PENDING_TEXT}.`)
    expect(outdoorStatus({ enabled: false, step: null, outsideTemp: 2 })).toBe('Dehors : 2 °C · règle coupée.')
    expect(outdoorStatus({ enabled: true, step: 'off', outsideTemp: null })).toBe(OUTDOOR_UNKNOWN_TEXT)
  })
})

describe('groupsOf', () => {
  it('la règle du dehors : ses quatre paliers, aucun mis en avant quand elle est coupée ; seule, le groupe Clim reste', () => {
    const row = groupsOf(sources)[3].rows[1]
    expect(row.steps?.map((step) => step.active)).toEqual([false, false, true, false])
    const off = groupsOf({ ...empty, acOutdoor: { enabled: false, step: 'mild', outsideTemp: 7 } })
    expect(off.map((group) => group.id)).toEqual(['ac'])
    expect(off[0].rows[0].steps?.some((step) => step.active)).toBe(false)
  })

  it('les groupes dans l’ordre, Claude avec ses quatre interrupteurs (dont le scan et les clips vides)', () => {
    const groups = groupsOf(sources).filter((group) => group.id !== 'vacation' && group.id !== 'absence')
    expect(groups.map((group) => group.id)).toEqual(['lights', 'ac', 'heating', 'shutters', 'claude'])
    expect(groups[1].rows[0].detail).toBe('Allumées à 8 h, éteintes à 10 h 30, avec leur dernier réglage.')
    expect(groups[2].rows[0].detail).toContain('3,5 °C')
    expect(groups[3].rows.map((row) => row.id)).toEqual(['shutter:1:open', 'shutter:1:close'])
    expect(groups[4].rows.map((row) => [row.id, row.on])).toEqual([
      ['claude:scan', true],
      ['claude:recaps', true],
      ['claude:alerts', false],
      ['claude:emptyClips', true],
    ])
    expect(groups[4].rows[3].name).toBe(EMPTY_CLIPS_NAME)
  })

  it('les groupes Absence et Vacances : bouton Je pars / Je reviens, voiture, vacances, anti-voleur, frigo', () => {
    const home = groupsOf({ ...empty, absence: { away: false, since: null }, carAbsence: { enabled: true, parked: true } })
    expect(home.map((group) => group.id)).toEqual(['absence'])
    expect(home[0].rows.map((row) => [row.id, row.on, row.button])).toEqual([
      ['absence', false, 'Je pars'],
      ['carAbsence', true, undefined],
    ])
    expect(home[0].rows[1].detail).toContain('Voiture dans l’allée.')
    const away = groupsOf({ ...empty, absence: { away: true, since: 1 }, carAbsence: { enabled: false, parked: false } })
    expect(away[0].rows[0].button).toBe('Je reviens')
    expect(away[0].rows[0].detail).toContain('Parti')
    expect(away[0].rows[1].detail).toContain('absente')
    expect(groupsOf({ ...empty, carAbsence: { enabled: false, parked: null } })[0].rows[0].detail).toContain('pas encore appris')
    const vacation = groupsOf({ ...empty, vacation: { enabled: true, since: 1 }, antiTheft: { enabled: true }, fridge: { watts: 0, on: false, rssi: 0 } })
    expect(vacation.map((group) => group.id)).toEqual(['vacation'])
    expect(vacation[0].rows.map((row) => [row.id, row.on])).toEqual([
      ['vacation', true],
      ['antiTheft', true],
      ['fridge', false],
    ])
  })

  it('la détection d’intrusion : une ligne du groupe Absence, qui se règle tout de suite', () => {
    const group = groupsOf({ ...empty, motionIntrusion: { enabled: true, siren: true } })
    expect(group.map((one) => one.id)).toEqual(['absence'])
    expect(group[0].rows.map((row) => [row.id, row.name, row.on])).toEqual([['motionIntrusion', MOTION_INTRUSION_NAME, true]])
    expect(withToggle(sources, 'motionIntrusion', true).motionIntrusion).toEqual({ enabled: true, siren: true })
    expect(withToggle(empty, 'motionIntrusion', true).motionIntrusion).toBeNull()
  })

  it('une source muette cache son groupe', () => {
    expect(groupsOf(empty)).toEqual([])
  })
})

describe('withToggle', () => {
  it('chaque sorte d’interrupteur change tout de suite', () => {
    expect(withToggle(sources, 'hue:r1', false).hue?.[0].enabled).toBe(false)
    expect(withToggle({ ...sources, hue: [...(sources.hue ?? []), { ...(sources.hue ?? [])[0], id: 'r2' }] }, 'hue:r1', false).hue?.[1].enabled).toBe(true)
    expect(withToggle(sources, 'ac', false).ac?.enabled).toBe(false)
    expect(withToggle(sources, 'acOutdoor', false).acOutdoor?.enabled).toBe(false)
    expect(withToggle(sources, 'heating', false).heating?.enabled).toBe(false)
    const next = withToggle(sources, 'shutter:1:close', true).shutters?.shutters
    expect(next?.[0].auto).toEqual({ open: true, close: true })
    expect(next?.[1].auto).toBeNull()
    expect(withToggle(sources, 'claude:emptyClips', false).claude).toEqual({ recaps: true, alerts: false, emptyClips: false, scan: true })
  })

  it('absence, voiture, frigo, anti-voleur et vacances changent tout de suite', () => {
    const base: AutomationSources = {
      ...empty,
      absence: { away: false, since: null },
      carAbsence: { enabled: false, parked: null },
      fridge: { watts: 0, on: false, rssi: 0 },
      antiTheft: { enabled: false },
      vacation: { enabled: false, since: null },
    }
    expect(withToggle(base, 'carAbsence', true).carAbsence?.enabled).toBe(true)
    expect(withToggle(base, 'fridge', true).fridge?.on).toBe(true)
    expect(withToggle(base, 'antiTheft', true).antiTheft?.enabled).toBe(true)
    const on = withToggle({ ...base, vacation: { enabled: false, since: 1 } }, 'vacation', true).vacation
    expect(on).toEqual({ enabled: true, since: 1 })
    expect(withToggle({ ...base, vacation: { enabled: true, since: 1 } }, 'vacation', false).vacation).toEqual({ enabled: false, since: null })
    expect(withToggle({ ...base, absence: { away: true, since: 2 } }, 'absence', true).absence).toEqual({ away: true, since: 2 })
    expect(withToggle({ ...base, absence: { away: true, since: 2 } }, 'absence', false).absence).toEqual({ away: false, since: null })
    for (const id of ['carAbsence', 'fridge', 'antiTheft', 'vacation', 'absence']) expect(withToggle(empty, id, true)).toEqual(empty)
  })

  it('« Night club » : la première ligne des lumières, qui change tout de suite ; absente, elle le reste', () => {
    const night: AutomationSources = { ...sources, nightClub: { enabled: false } }
    const lights = groupsOf(night).find((group) => group.id === 'lights')
    expect(lights?.rows[0]).toMatchObject({ id: 'nightClub', name: 'Night club', on: false })
    expect(withToggle(night, 'nightClub', true).nightClub).toEqual({ enabled: true })
    expect(withToggle({ ...empty, nightClub: null }, 'nightClub', true).nightClub).toBeNull()
  })

  it('une source absente reste absente', () => {
    expect(withToggle(empty, 'hue:r1', true)).toEqual(empty)
    expect(withToggle(empty, 'ac', true)).toEqual(empty)
    expect(withToggle(empty, 'acOutdoor', true)).toEqual(empty)
    expect(withToggle(empty, 'heating', true)).toEqual(empty)
    expect(withToggle(empty, 'shutter:1:open', true)).toEqual(empty)
    expect(withToggle(empty, 'claude:recaps', true)).toEqual(empty)
  })
})
