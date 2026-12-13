import { act, fireEvent, render, screen } from '@testing-library/react'
import { fetchZigbee, pairOpening } from '@/lib/api'
import { flush } from '@/test/fetch'
import type { Opening, ZigbeeState } from '@/types'
import OpeningsPanel from './OpeningsPanel'

vi.mock('@/lib/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api')>()),
  fetchZigbee: vi.fn(),
  pairOpening: vi.fn(),
}))

const opening = (id: string, name: string, over: Partial<Opening> = {}): Opening => ({ id, name, paired: false, open: null, battery: null, at: null, alert: false, ...over })
const state: ZigbeeState = { online: true, pairing: null, openings: [opening('porte', 'Porte', { paired: true, open: false, battery: 90 }), opening('salon', 'Fenêtre du salon')] }

const settle = async () => {
  await act(async () => {
    await flush()
  })
}

// Une clé par test : la lecture partagée garde la dernière réponse de chaque clé.
const show = async (key: string, read: ZigbeeState) => {
  vi.mocked(fetchZigbee).mockResolvedValue(read)
  const view = render(<OpeningsPanel apiKey={key} />)
  await settle()
  return view
}

describe('OpeningsPanel', () => {
  it('rien tant que `/zigbee` ne répond pas, ni sans liste d’ouvertures', async () => {
    vi.mocked(fetchZigbee).mockRejectedValue(new Error('muet'))
    const silent = render(<OpeningsPanel apiKey="muet" />)
    await settle()
    expect(silent.container).toBeEmptyDOMElement()
    const bare = await show('nu', {} as ZigbeeState)
    expect(bare.container).toBeEmptyDOMElement()
  })

  it('le titre, l’état de chaque emplacement, et « Associer » pour ceux qui manquent seulement', async () => {
    await show('liste', state)
    expect(fetchZigbee).toHaveBeenCalledWith('liste')
    expect(screen.getByText('Ouvertures · 1/2 associés')).not.toHaveClass('text-danger')
    expect(screen.getByText('Fermé · 90 %')).toBeInTheDocument()
    expect(screen.getByText('non associé')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { hidden: true }).map((button) => button.getAttribute('aria-label'))).toEqual(['Associer : Fenêtre du salon'])
    expect(screen.queryByText(/Clé Zigbee absente/)).toBeNull()
  })

  it('une clé Zigbee absente est dite ; une ouverture en alerte est en rouge, titre compris', async () => {
    await show('alerte', { online: false, pairing: null, openings: [opening('porte', 'Porte', { paired: true, open: true, alert: true })] })
    expect(screen.getByText('Clé Zigbee absente : les détecteurs ne sont pas encore écoutés.')).toBeInTheDocument()
    expect(screen.getByText('Ouvertures · 1/1 associés · 1 ouvert')).toHaveClass('text-danger')
    expect(screen.getByText('Porte')).toHaveClass('text-danger')
    expect(screen.getByText('Ouvert')).toHaveClass('text-danger')
  })

  it('« Associer » demande l’association et montre aussitôt la réponse ; « Annuler » l’arrête', async () => {
    await show('pair', state)
    vi.mocked(pairOpening).mockResolvedValueOnce({ ...state, pairing: 'salon' }).mockResolvedValueOnce(state)
    fireEvent.click(screen.getByRole('button', { name: 'Associer : Fenêtre du salon', hidden: true }))
    expect(pairOpening).toHaveBeenLastCalledWith('pair', 'salon')
    await settle()
    expect(screen.getByText('Retirez la languette du capteur (ou maintenez son bouton 5 s).')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Annuler : Fenêtre du salon', hidden: true }))
    expect(pairOpening).toHaveBeenLastCalledWith('pair', null)
    await settle()
    expect(screen.getByRole('button', { name: 'Associer : Fenêtre du salon', hidden: true })).toBeInTheDocument()
  })

  it('une association refusée laisse le panneau comme il était', async () => {
    await show('refus', state)
    vi.mocked(pairOpening).mockRejectedValueOnce(new Error('refus'))
    fireEvent.click(screen.getByRole('button', { name: 'Associer : Fenêtre du salon', hidden: true }))
    await settle()
    expect(screen.getByRole('button', { name: 'Associer : Fenêtre du salon', hidden: true })).toBeInTheDocument()
    expect(screen.queryByText(/Retirez la languette/)).toBeNull()
  })
})
