import { fireEvent, render, screen } from '@testing-library/react'
import Home from './Home'

vi.mock('@/components/House3D', () => ({
  default: (props: { apiKey: string; onOpenCamera?: (name: string, eventId?: string) => void }) => (
    <button data-testid="house3d" onClick={() => props.onOpenCamera?.('voliere-toit', 'e1')}>
      {props.apiKey}
    </button>
  ),
}))

vi.mock('@/components/HomeBar', () => ({
  default: (props: { apiKey: string; active?: boolean }) => <p data-testid="homebar">{`${props.apiKey}:${String(props.active)}`}</p>,
}))

vi.mock('@/components/OpeningsPanel', () => ({
  default: (props: { apiKey: string }) => <p data-testid="openings">{props.apiKey}</p>,
}))

describe('Home', () => {
  it('montre la vue 3D, chargée à part (un texte d’attente d’abord), et lui passe l’ouverture d’une caméra', async () => {
    const onOpenCamera = vi.fn()
    render(<Home apiKey="k" onOpenCamera={onOpenCamera} />)
    expect(screen.getByText('Chargement de la vue 3D…')).toBeInTheDocument()
    expect(await screen.findByTestId('house3d')).toHaveTextContent('k')
    expect(screen.queryByText('Chargement de la vue 3D…')).toBeNull()
    fireEvent.click(screen.getByTestId('house3d'))
    // Le clip d'un warning de mouvement suit jusqu'à l'ouverture de la caméra.
    expect(onOpenCamera).toHaveBeenCalledWith('voliere-toit', 'e1')
  })

  it('monte la barre au-dessus de la 3D, avec la clé et l’état actif', () => {
    const view = render(<Home apiKey="k" onOpenCamera={vi.fn()} active={false} />)
    expect(screen.getByTestId('homebar')).toHaveTextContent('k:false')
    view.rerender(<Home apiKey="k" onOpenCamera={vi.fn()} />)
    expect(screen.getByTestId('homebar')).toHaveTextContent('k:true')
  })

  // (Après la première : la vue 3D, chargée à part, ne fait attendre qu’une fois.)
  it('les détecteurs d’ouverture sont sous la vue 3D, avec la clé', async () => {
    render(<Home apiKey="k" onOpenCamera={vi.fn()} />)
    const scene = await screen.findByTestId('house3d')
    const openings = screen.getByTestId('openings')
    expect(openings).toHaveTextContent('k')
    expect(scene.compareDocumentPosition(openings) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })
})
