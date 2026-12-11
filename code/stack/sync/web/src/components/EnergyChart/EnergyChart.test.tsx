import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import { buildEnergyTree } from '@/lib/energyTree'
import type { EnergyPoint, HeatingRun } from '@/types'
import EnergyChart from '@/components/EnergyChart'
import { DAY_SECONDS, EMPTY_TEXT, HOUR_SECONDS, INSTANT_NOTE, NONE_TEXT, RUNS_NOTE, TEMPERATURE_NOTE } from './constants'

vi.mock('@/lib/api', () => ({ fetchEnergySeries: vi.fn(), fetchEnergyLive: vi.fn(), fetchTemperatures: vi.fn(() => Promise.resolve([])) }))
const fetchEnergyLive = vi.mocked(api.fetchEnergyLive)
const fetchTemperatures = vi.mocked(api.fetchTemperatures)
const fetchEnergySeries = vi.mocked(api.fetchEnergySeries)

const lastWindow = () => {
  const [from, to] = fetchEnergySeries.mock.calls[fetchEnergySeries.mock.calls.length - 1]
  return { from, to }
}
const pressed = (name: string) => screen.getByRole('button', { name }).getAttribute('aria-pressed')

beforeEach(() => {
  fetchEnergyLive.mockReset()
  fetchEnergyLive.mockResolvedValue([])
  fetchEnergySeries.mockReset()
  fetchEnergySeries.mockResolvedValue({ points: [], runs: [] })
})

describe('EnergyChart', () => {
  it('au départ : 7 jours, tout sauf les caméras et le processeur, la note de l’intervalle, et le tableau sans arbre', async () => {
    render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    expect(lastWindow().to - lastWindow().from).toBe(7 * DAY_SECONDS)
    expect(screen.getByText('Consommation dans le temps')).toBeTruthy()
    expect(screen.getByText('0,00 kWh · 0,00 €')).toBeTruthy()
    expect(screen.getByRole('tab', { name: '7 jours' }).getAttribute('aria-selected')).toBe('true')
    expect(pressed('Pompes à chaleur')).toBe('true')
    expect(pressed('Caméras')).toBe('false')
    expect(pressed('Mini PC (processeur)')).toBe('false')
    expect(screen.getByText(EMPTY_TEXT)).toBeTruthy()
    expect(screen.getByText('Moyenne par tranche de 3 heures.')).toBeTruthy()
    expect(screen.getByText('Consommation électrique indisponible.')).toBeTruthy()
  })

  it('trace une courbe par source affichée ; la période de chaque source va au tableau, affichée ou non', async () => {
    const at = Math.floor(Date.now() / 1000) - 3_600
    const points: EnergyPoint[] = [
      { source: 'ac', at: at - 86_400, wh: 500, cost: 0.1 },
      { source: 'ac', at, wh: 1500, cost: 0.3 },
      { source: 'machine', at, wh: 250, cost: 0.05 },
    ]
    fetchEnergySeries.mockResolvedValue({ points, runs: [] })
    const tree = buildEnergyTree(null, null, { since: null, kwh: 9, cost: 1.5, watts: 10, on: true, onSeconds: 45, onSince: null })
    const { container } = render(<EnergyChart refreshTick={0} tree={tree} />)
    await waitFor(() => expect(container.querySelectorAll('svg path').length).toBeGreaterThan(0))
    // Le total du graphique : le processeur n'est pas compté en plus, la baie mesurée le contient.
    expect(await screen.findByText('2,00 kWh · 0,40 €')).toBeTruthy()
    expect(screen.getByRole('columnheader', { name: 'Sur 7 jours' })).toBeTruthy()
    const row = screen.getByText('Mini PC (processeur seul)').closest('tr') as HTMLElement
    expect(row.textContent).toContain('0,25 kWh · 0,05 €')
  })

  it('une autre période recharge ; sur 24 h le chauffage montre chaque chauffe', async () => {
    const run: HeatingRun = { at: Math.floor(Date.now() / 1000) - 600, seconds: 300, watts: [1800, 1810], mean: 1805 }
    fetchEnergySeries.mockResolvedValue({ points: [], runs: [run] })
    const { container } = render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('tab', { name: '24 h' }))
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(2))
    expect(lastWindow().to - lastWindow().from).toBe(DAY_SECONDS)
    expect(await screen.findByText(`Moyenne par heure. ${RUNS_NOTE}`)).toBeTruthy()
    await waitFor(() => expect(container.querySelectorAll('svg path').length).toBeGreaterThan(0))
    // Sans le chauffage, la note ne parle plus des chauffes.
    fireEvent.click(screen.getByRole('button', { name: 'Chauffage volière' }))
    expect(screen.getByText('Moyenne par heure.')).toBeTruthy()
  })

  it('« Instant » : les mesures de la dernière heure, une courbe par source, relues à chaque rafraîchissement', async () => {
    const at = Math.floor(Date.now() / 1000)
    fetchEnergyLive.mockResolvedValue([
      { source: 'rack', at: at - 120, watts: 40 },
      { source: 'rack', at: at - 60, watts: 55 },
      { source: 'cameras', at: at - 60, watts: 12 },
    ])
    const { container, rerender } = render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    expect(fetchEnergyLive).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('tab', { name: 'Instant' }))
    await waitFor(() => expect(fetchEnergyLive).toHaveBeenCalledTimes(1))
    expect(lastWindow().to - lastWindow().from).toBe(HOUR_SECONDS)
    expect(screen.getByText(INSTANT_NOTE)).toBeTruthy()
    await waitFor(() => expect(container.querySelectorAll('svg path').length).toBeGreaterThan(0))
    rerender(<EnergyChart refreshTick={1} tree={null} />)
    await waitFor(() => expect(fetchEnergyLive).toHaveBeenCalledTimes(2))
  })

  it('« Dates… » montre deux dates, et chacune recharge la période choisie', async () => {
    render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    expect(screen.queryByLabelText('Du')).toBeNull()
    fireEvent.click(screen.getByRole('tab', { name: 'Dates…' }))
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(2))
    fireEvent.change(screen.getByLabelText('Du'), { target: { value: '2026-11-01' } })
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(3))
    fireEvent.change(screen.getByLabelText('au'), { target: { value: '2026-11-03' } })
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(4))
    expect(lastWindow().to - lastWindow().from).toBe(3 * DAY_SECONDS)
    expect((screen.getByLabelText('Du') as HTMLInputElement).value).toBe('2026-11-01')
    expect((screen.getByLabelText('au') as HTMLInputElement).value).toBe('2026-11-03')
  })

  it('les sources se cochent et se décochent ; aucune : le graphique laisse la place à une phrase', async () => {
    render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Caméras' }))
    expect(pressed('Caméras')).toBe('true')
    for (const name of ['Pompes à chaleur', 'Chauffage volière', 'Baie réseau (mesurée)', 'Frigo', 'Bureau (PC fixe)', 'Machine à laver', 'Caméras', 'Lampes Hue']) fireEvent.click(screen.getByRole('button', { name }))
    expect(screen.getByText(NONE_TEXT)).toBeTruthy()
    expect(screen.queryByText(EMPTY_TEXT)).toBeNull()
  })

  it('recharge à chaque rafraîchissement de la page ; une lecture en échec garde ce qui est montré', async () => {
    const { rerender } = render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    fetchEnergySeries.mockRejectedValue(new Error('coupure'))
    rerender(<EnergyChart refreshTick={1} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(2))
    expect(screen.getByText('Consommation dans le temps')).toBeTruthy()
  })

  it('les températures des sources affichées s’ajoutent au graphique, avec leur note', async () => {
    const at = Math.floor(Date.now() / 1000)
    fetchTemperatures.mockResolvedValueOnce([
      { name: 'clim_salon', at: at - HOUR_SECONDS, celsius: 19 },
      { name: 'clim_salon', at: at - 60, celsius: 21 },
    ])
    render(<EnergyChart refreshTick={0} tree={null} />)
    expect(await screen.findByText('Salon')).toBeTruthy()
    expect(screen.getByText('21 °C')).toBeTruthy()
    expect(screen.getByText(`Moyenne par tranche de 3 heures. ${TEMPERATURE_NOTE}`)).toBeTruthy()
    expect(fetchTemperatures).toHaveBeenLastCalledWith(8)
  })

  it('des températures illisibles ne privent pas de la consommation', async () => {
    fetchTemperatures.mockRejectedValueOnce(new Error('coupure'))
    fetchEnergySeries.mockResolvedValue({ points: [{ source: 'ac', at: Math.floor(Date.now() / 1000) - HOUR_SECONDS, wh: 1500, cost: 0.3 }], runs: [] })
    render(<EnergyChart refreshTick={0} tree={null} />)
    expect(await screen.findByText('1,50 kWh · 0,30 €')).toBeTruthy()
  })

  it('une réponse arrivée après le démontage est ignorée', async () => {
    let resolve: (value: { points: EnergyPoint[]; runs: HeatingRun[] }) => void = () => undefined
    fetchEnergySeries.mockReturnValue(new Promise((done) => (resolve = done)))
    const { unmount } = render(<EnergyChart refreshTick={0} tree={null} />)
    await waitFor(() => expect(fetchEnergySeries).toHaveBeenCalledTimes(1))
    unmount()
    await act(async () => resolve({ points: [], runs: [] }))
    expect(fetchEnergySeries).toHaveBeenCalledTimes(1)
  })
})
