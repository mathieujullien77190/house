import { fireEvent, render, screen } from '@testing-library/react'
import Home from './Home'

vi.mock('@/components/House3D', () => ({
  default: (props: { apiKey: string; onOpenCamera?: (name: string, eventId?: string) => void }) => (
    <button data-testid="house3d" onClick={() => props.onOpenCamera?.('voliere-toit', 'e1')}>
      {props.apiKey}
    </button>
  ),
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
})
