import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/lib/api'
import type { FilteredPage, Row, TableSummary } from '@/types'
import TableSection from '@/components/TableSection'
import { renderCell } from './UI'
import { curvePoints, curveSummary, decimalText, euroAmount, isTimestamp, mediaOf, sumsText } from './helpers'

vi.mock('@/lib/api', () => ({ fetchTable: vi.fn() }))
const fetchTable = vi.mocked(api.fetchTable)

const page = (items: Row[], patch: Partial<FilteredPage<Row>> = {}): FilteredPage<Row> => ({ items, total: items.length, page: 0, size: 20, options: ['voliere-interieur'], ...patch })
const events: TableSummary = { name: 'events', columns: ['id', 'camera', 'started_at'], count: 2, filters: { match: 'camera', date: true } }
const open = () => fireEvent.click(screen.getByRole('button', { name: /Déplier/ }))

beforeEach(() => {
  fetchTable.mockReset()
  fetchTable.mockResolvedValue(page([]))
})

describe('helpers', () => {
  it('mediaOf reconnaît les clips et les images du disque', () => {
    expect(mediaOf('clip_path', 'clips/a.mp4')).toEqual({ path: 'clips/a.mp4', kind: 'video' })
    expect(mediaOf('clip_web_path', 'clips/a.h264.mp4')).toEqual({ path: 'clips/a.h264.mp4', kind: 'video' })
    expect(mediaOf('path', 'snapshots/a.jpg')).toEqual({ path: 'snapshots/a.jpg', kind: 'image' })
    expect(mediaOf('path', 'autre.txt')).toBeNull()
    expect(mediaOf('clip_path', 'a.txt')).toBeNull()
    expect(mediaOf('clip_path', 3)).toBeNull()
    expect(mediaOf('autre', 'a.mp4')).toBeNull()
  })

  it('isTimestamp : un nombre dans une colonne _at', () => {
    expect(isTimestamp('started_at', 5)).toBe(true)
    expect(isTimestamp('started_at', '5')).toBe(false)
    expect(isTimestamp('id', 5)).toBe(false)
  })
})

describe('euroAmount', () => {
  it('toujours deux décimales', () => {
    expect(euroAmount(1.5)).toBe('1,50')
    expect(euroAmount(0.5265)).toBe('0,53')
    expect(euroAmount(0)).toBe('0,00')
  })
})

describe('decimalText', () => {
  it('au plus trois décimales, sans zéros de fin', () => {
    expect(decimalText(47.73388888)).toBe('47,734')
    expect(decimalText(0.5)).toBe('0,5')
  })
})

describe('sumsText', () => {
  it('heures et minutes, ou minutes seules, sans coût', () => {
    expect(sumsText({ minutes: 125 })).toBe(' · activé 2 h 05')
    expect(sumsText({ minutes: 35 })).toBe(' · activé 35 min')
  })

  it('vide sans sommes ou sans les minutes', () => {
    expect(sumsText(undefined)).toBe('')
    expect(sumsText({})).toBe('')
  })
})

describe('renderCell : opening_log', () => {
  it('ouvert et absence en vrai ou faux ; une autre valeur telle quelle', () => {
    const text = (column: string, value: number) => render(<div>{renderCell(column, value, () => undefined)}</div>).container.textContent
    expect(text('open', 1)).toBe('true')
    expect(text('away', 0)).toBe('false')
    expect(text('open', 2)).toBe('2')
  })
})

describe('renderCell', () => {
  const show = (column: string, value: string | number | null) => render(<div>{renderCell(column, value, onOpen)}</div>).container
  const onOpen = vi.fn()

  it('null s’écrit null, en italique', () => {
    expect(show('x', null).querySelector('i')?.textContent).toBe('null')
    expect(show('x', undefined as unknown as null).querySelector('i')?.textContent).toBe('null')
  })

  it('le journal des analyses de Claude : résultat en pastille de couleur, catégorie en icône et en mots', () => {
    expect(show('result', 'positive').textContent).toBe('positif')
    expect(show('result', 'positive').querySelector('span')?.className).toContain('text-green')
    expect(show('result', 'negative').textContent).toBe('négatif')
    expect(show('result', 'negative').querySelector('span')?.className).toContain('text-muted')
    expect(show('result', 'doubt').querySelector('span')?.className).toContain('text-orange')
    // une valeur inconnue s'écrit telle quelle, en pastille neutre
    expect(show('result', 'autre').textContent).toBe('autre')
    expect(show('kind', 'cat').textContent).toBe('🐈 chat')
    expect(show('kind', 'person').textContent).toBe('👤 humain')
    expect(show('kind', 'inconnue').textContent).toBe('inconnue')
  })

  it('un média devient un bouton « voir »', () => {
    const container = show('clip_path', 'clips/cam/a.mp4')
    expect(container.textContent).toContain('clips/cam/a.mp4')
    fireEvent.click(container.querySelector('button') as HTMLButtonElement)
    expect(onOpen).toHaveBeenCalledWith({ path: 'clips/cam/a.mp4', kind: 'video' })
  })

  it('un horodatage devient une date sur deux lignes', () => {
    expect(show('started_at', new Date(2026, 10, 7, 14, 5, 9).getTime() / 1000).textContent).toContain('14:05:09')
  })

  it('une adresse devient un lien', () => {
    const link = show('url', 'http://x/y').querySelector('a')
    expect(link?.getAttribute('href')).toBe('http://x/y')
    expect(link?.getAttribute('target')).toBe('_blank')
  })

  it('une colonne url non texte, label, camera, ip et le reste', () => {
    expect(show('url', 4).querySelector('a')).toBeNull()
    expect(show('url', 4).textContent).toBe('4')
    expect(show('label', 'oiseau').querySelector('span')?.textContent).toBe('oiseau')
    expect(show('camera', 'cam').querySelector('span')?.textContent).toBe('cam')
    expect(show('ip', '1.2.3.4').querySelector('span')?.textContent).toBe('1.2.3.4')
    expect(show('autre', 'texte').textContent).toBe('texte')
    expect(show('wh_peak', 12).textContent).toBe('12')
    expect(show('wh_peak', 47.73388888).textContent).toBe('47,734')
    expect(show('cost', 0.5265).textContent).toBe('0,53')
    expect(show('cost_estimated', 0.5265).textContent).toBe('0,53')
  })
})

describe('TableSection', () => {
  it('est repliée au départ : rien n’est chargé avant le clic sur le titre', async () => {
    render(<TableSection table={events} refreshTick={0} onOpen={() => undefined} />)
    expect(screen.getByText('2 ligne(s)')).toBeTruthy()
    expect(fetchTable).not.toHaveBeenCalled()
    open()
    await waitFor(() => expect(fetchTable).toHaveBeenCalledWith('events', 0, 20, { match: '', day: '' }))
    fireEvent.click(screen.getByRole('button', { name: /Replier/ }))
  })

  it('montre les sommes dans l’en-tête, repliée (celles de la table) puis dépliée (celles du filtre)', async () => {
    const log: TableSummary = { name: 'heating_log', columns: ['id', 'minutes', 'cost'], count: 3, sums: { minutes: 125 } }
    fetchTable.mockResolvedValue(page([{ id: 1, minutes: 5, cost: 0.25 }], { total: 1, sums: { minutes: 5 } }))
    render(<TableSection table={log} refreshTick={0} onOpen={() => undefined} />)
    expect(screen.getByText('3 ligne(s) · activé 2 h 05')).toBeTruthy()
    open()
    await screen.findByText('1 ligne(s) · activé 5 min')
  })

  it('montre les lignes une fois dépliée, et recharge quand la page se rafraîchit', async () => {
    fetchTable.mockResolvedValue(page([{ id: 'a', camera: 'cam', started_at: 1_700_000_000 }, { id: 'b', camera: null, started_at: 5 }], { total: 45 }))
    const { rerender } = render(<TableSection table={events} refreshTick={0} onOpen={() => undefined} />)
    open()
    await screen.findByText('a')
    expect(screen.getByText('45 ligne(s)')).toBeTruthy()
    rerender(<TableSection table={events} refreshTick={1} onOpen={() => undefined} />)
    await waitFor(() => expect(fetchTable).toHaveBeenCalledTimes(2))
    fireEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
    await waitFor(() => expect(fetchTable).toHaveBeenLastCalledWith('events', 1, 20, { match: '', day: '' }))
  })

  it('filtre par valeur et par jour, revient à la première page, et efface les filtres', async () => {
    fetchTable.mockResolvedValue(page([{ id: 'a', camera: 'cam', started_at: 1 }], { total: 45 }))
    render(<TableSection table={events} refreshTick={0} onOpen={() => undefined} />)
    open()
    await screen.findByText('a')
    fireEvent.click(screen.getByRole('button', { name: 'Page suivante' }))
    await waitFor(() => expect(fetchTable).toHaveBeenLastCalledWith('events', 1, 20, expect.anything()))
    fireEvent.click(screen.getByRole('combobox', { name: 'Caméra' }))
    fireEvent.click(await screen.findByRole('option', { name: 'voliere-interieur' }))
    await waitFor(() => expect(fetchTable).toHaveBeenLastCalledWith('events', 0, 20, { match: 'voliere-interieur', day: '' }))
    const day = document.querySelector('input[type="date"]') as HTMLInputElement
    fireEvent.change(day, { target: { value: '2026-11-07' } })
    await waitFor(() => expect(fetchTable).toHaveBeenLastCalledWith('events', 0, 20, { match: 'voliere-interieur', day: '2026-11-07' }))
    fireEvent.click(screen.getByRole('button', { name: 'Effacer les filtres' }))
    await waitFor(() => expect(fetchTable).toHaveBeenLastCalledWith('events', 0, 20, { match: '', day: '' }))
  })

  it('une table sans filtre, sans id : clés de repli', async () => {
    fetchTable.mockResolvedValue(page([{ camera: 'cam', taken_at: 7 }, { url: 'u' }]))
    const table: TableSummary = { name: 'snapshots', columns: ['camera', 'taken_at', 'url'], count: 2 }
    render(<TableSection table={table} refreshTick={0} onOpen={() => undefined} />)
    open()
    await screen.findByText('cam')
    expect(document.querySelector('input[type="date"]')).toBeNull()
  })

  it('une table à filtre de date seule, ou à valeur seule', async () => {
    const dateOnly: TableSummary = { name: 'events', columns: ['id'], count: 0, filters: { match: null, date: true } }
    const { unmount } = render(<TableSection table={dateOnly} refreshTick={0} onOpen={() => undefined} />)
    open()
    await waitFor(() => expect(fetchTable).toHaveBeenCalled())
    expect(document.querySelector('input[type="date"]')).not.toBeNull()
    expect(screen.queryByRole('combobox')).toBeNull()
    unmount()
    const matchOnly: TableSummary = { name: 'hue_events', columns: ['id'], count: 0, filters: { match: 'name', date: false } }
    render(<TableSection table={matchOnly} refreshTick={0} onOpen={() => undefined} />)
    open()
    await screen.findByRole('combobox', { name: 'Matériel Hue' })
    expect(document.querySelector('input[type="date"]')).toBeNull()
  })

  it('une erreur de lecture est ignorée ; une réponse tardive après le démontage aussi', async () => {
    fetchTable.mockRejectedValueOnce(new Error('hors ligne'))
    const { unmount } = render(<TableSection table={events} refreshTick={0} onOpen={() => undefined} />)
    open()
    await waitFor(() => expect(fetchTable).toHaveBeenCalledTimes(1))
    await act(async () => undefined)
    let resolve: (value: FilteredPage<Row>) => void = () => undefined
    fetchTable.mockReturnValueOnce(new Promise((done) => (resolve = done)))
    fireEvent.click(screen.getByRole('button', { name: /Replier/ }))
    fireEvent.click(screen.getByRole('button', { name: /Déplier/ }))
    await waitFor(() => expect(fetchTable).toHaveBeenCalledTimes(2))
    unmount()
    await act(async () => resolve(page([])))
  })

  it('heating_log : colonnes principales dans l’ordre, le reste au clic sur la ligne', async () => {
    // La seconde ligne n'a pas de note : son détail l'écrit null.
    fetchTable.mockResolvedValue(page([{ id: 1, started_at: 5, origin: 'règle', minutes: 30, temperature: 4.5, note: 'gel annoncé', cost: 0.12 }, { id: 2, started_at: 6, origin: 'main', minutes: 10, temperature: null, cost: 0.04 }]))
    const table: TableSummary = {
      name: 'heating_log',
      columns: ['id', 'started_at', 'origin', 'minutes', 'temperature', 'note', 'cost'],
      count: 1,
      filters: { match: null, date: true },
    }
    render(<TableSection table={table} refreshTick={0} onOpen={() => undefined} />)
    open()
    await screen.findByText('règle')
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['id', 'started_at', 'origin', 'minutes', 'temperature'])
    const row = screen.getByText('règle').closest('tr') as HTMLElement
    fireEvent.click(row)
    expect(await screen.findByText('note')).toBeTruthy()
    expect(screen.getByText('gel annoncé')).toBeTruthy()
    // Le coût reste en base : ni colonne, ni détail.
    expect(screen.queryByText('cost')).toBeNull()
    fireEvent.click(row)
    await waitFor(() => expect(screen.queryByText('note')).toBeNull())
  })
})

describe('courbe d’une chauffe', () => {
  it('curvePoints : une valeur par pas depuis le début, sans celles sous le seuil ni les textes faux ; vide si la cellule n’est pas une liste', () => {
    expect(curvePoints('1800, 1810,x,3,1790', 100, 10, 5)).toEqual([
      { x: 100, y: 1800 },
      { x: 110, y: 1810 },
      { x: 140, y: 1790 },
    ])
    expect(curvePoints(null, 100, 10, 5)).toEqual([])
    expect(curvePoints('1800', null, 10, 5)).toEqual([])
  })

  it('curveSummary : moyenne, minimum, maximum et nombre de mesures ; vide sans point', () => {
    expect(curveSummary([{ y: 100 }, { y: 200.4 }, { y: 300 }], ' W')).toBe('moyenne 200 W · de 100 à 300 W · 3 mesures')
    expect(curveSummary([], ' W')).toBe('')
  })

  it('heating_log : la courbe des puissances sous le détail de la ligne qui en porte, rien pour une ligne sans mesure', async () => {
    fetchTable.mockResolvedValue(page([{ id: 1, started_at: 5, origin: 'règle', minutes: 5, temperature: 4.5, cost: 0.12, watts: '1800,1810,1790' }, { id: 2, started_at: 6, origin: 'main', minutes: 10, temperature: null, cost: 0.04, watts: null }]))
    const table: TableSummary = { name: 'heating_log', columns: ['id', 'started_at', 'origin', 'minutes', 'temperature', 'cost', 'watts'], count: 2 }
    render(<TableSection table={table} refreshTick={0} onOpen={() => undefined} />)
    open()
    fireEvent.click((await screen.findByText('règle')).closest('tr') as HTMLElement)
    expect(await screen.findByText(/^moyenne 1.800 W · de 1.790 à 1.810 W · 3 mesures$/)).toBeTruthy()
    expect(screen.getByRole('img', { name: 'Puissance pendant la chauffe' })).toBeTruthy()
    fireEvent.click(screen.getByText('main').closest('tr') as HTMLElement)
    await waitFor(() => expect(screen.queryByText(/^moyenne/)).toBeNull())
  })
})

describe('claude_scans', () => {
  it('est repliée au chargement comme les autres tables : sa page ne se charge qu’au clic', async () => {
    const scans: TableSummary = { name: 'claude_scans', columns: ['scanned_at', 'camera', 'result', 'kind', 'clip_started_at'], count: 1, filters: { match: 'camera', date: true } }
    fetchTable.mockResolvedValue(page([{ scanned_at: 1796175493, camera: 'pommier', result: 'negative', kind: null, clip_started_at: 1796175405 }]))
    render(<TableSection table={scans} refreshTick={0} onOpen={() => undefined} />)
    expect(fetchTable).not.toHaveBeenCalled()
    open()
    expect(await screen.findByText('négatif')).toBeTruthy()
  })
})

describe('ac_energy', () => {
  it('ajoute à droite la colonne calculée cost_estimated (le coût × le rapport du Linky), vide sans coût', async () => {
    const table: TableSummary = { name: 'ac_energy', columns: ['unit', 'hour', 'wh_offpeak', 'wh_peak', 'cost', 'seconds_on'], count: 2 }
    fetchTable.mockResolvedValue(page([{ unit: 'chambre-matou', hour: 'h1', wh_offpeak: 47.73388888, wh_peak: 0, cost: 1 }, { unit: 'salon', hour: 'h2', wh_offpeak: 1, wh_peak: 0, cost: null }]))
    render(<TableSection table={table} refreshTick={0} onOpen={() => undefined} />)
    open()
    await screen.findByText('chambre-matou')
    expect(screen.getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['unit', 'hour', 'wh_offpeak', 'wh_peak', 'cost', 'cost_estimated'])
    const cells = (unit: string) => [...(screen.getByText(unit).closest('tr') as HTMLElement).querySelectorAll('td')].slice(0, 6).map((cell) => cell.textContent)
    expect(cells('chambre-matou')).toEqual(['chambre-matou', 'h1', '47,734', '0', '1,00', '0,77'])
    expect(cells('salon')).toEqual(['salon', 'h2', '1', '0', 'null', 'null'])
  })
})
