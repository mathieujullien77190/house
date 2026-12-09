import { fireEvent, render, screen } from '@testing-library/react'
import CastButton from './CastButton'
import { LABEL_START, LABEL_STOP } from './constants'

describe('CastButton', () => {
  it('au repos : « Voir sur la télé », un clic appelle', () => {
    const onToggle = vi.fn()
    render(<CastButton casting={false} busy={false} onToggle={onToggle} />)
    const button = screen.getByRole('button', { name: LABEL_START })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    fireEvent.click(button)
    expect(onToggle).toHaveBeenCalledTimes(1)
  })
  it('en diffusion : « Arrêter sur la télé » ; demande en route : désactivé', () => {
    render(<CastButton casting busy onToggle={() => undefined} />)
    const button = screen.getByRole('button', { name: LABEL_STOP })
    expect(button).toHaveAttribute('aria-pressed', 'true')
    expect(button).toBeDisabled()
  })
})
