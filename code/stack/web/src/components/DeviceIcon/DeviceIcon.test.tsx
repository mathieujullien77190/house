import { render } from '@testing-library/react'
import { LuCircleHelp, LuSmartphone } from 'react-icons/lu'
import { MdOutlineOutlet } from 'react-icons/md'
import { RiLightbulbFill } from 'react-icons/ri'
import { TbAirConditioning } from 'react-icons/tb'
import DeviceIcon from './DeviceIcon'
import { categoryOf, iconOf } from './helpers'

const device = (over: Partial<Parameters<typeof iconOf>[0]> = {}) => ({ type: null, name: 'Appareil', vendor: null, ...over })

describe('iconOf', () => {
  it('le nom ou le fabricant d’abord (le premier qui correspond gagne)', () => {
    expect(iconOf(device({ vendor: 'Philips Lighting', type: 'smartphone' }))).toBe(RiLightbulbFill)
    expect(iconOf(device({ name: 'Clim salon' }))).toBe(TbAirConditioning)
  })

  it('sinon le type de la box ; type inconnu ou absent : le point d’interrogation', () => {
    expect(iconOf(device({ type: 'smartphone' }))).toBe(LuSmartphone)
    // Une prise connectée (type « Prise » choisi dans la box) : une prise murale.
    expect(iconOf(device({ type: 'outlet' }))).toBe(MdOutlineOutlet)
    expect(iconOf(device({ type: 'machin' }))).toBe(LuCircleHelp)
    expect(iconOf(device())).toBe(LuCircleHelp)
  })
})

describe('categoryOf', () => {
  it('le nom ou le fabricant d’abord, sinon le type de la box ; type inconnu ou absent : Autres', () => {
    expect(categoryOf(device({ vendor: 'Espressif', type: 'smartphone' }))).toBe('Modules ESP32')
    expect(categoryOf(device({ type: 'smartphone' }))).toBe('Téléphones et tablettes')
    expect(categoryOf(device({ type: 'outlet' }))).toBe('Prises')
    expect(categoryOf(device({ type: 'machin' }))).toBe('Autres')
    expect(categoryOf(device())).toBe('Autres')
  })
})

describe('DeviceIcon', () => {
  it('dessine une icône cachée aux lecteurs d’écran', () => {
    const { container } = render(<DeviceIcon device={device({ type: 'smartphone' })} />)
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true')
  })
})
