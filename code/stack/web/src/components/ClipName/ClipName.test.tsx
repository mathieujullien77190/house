import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import ClipName from './ClipName'

const field = () => screen.getByRole('textbox', { name: 'Nom du clip' })

describe('ClipName', () => {
  it('montre le nom, ou « nom en cours… » tant qu’il n’y en a pas', () => {
    const { rerender } = render(<ClipName name="" onSave={vi.fn()} />)
    expect(field()).toHaveValue('')
    expect(field()).toHaveAttribute('placeholder', 'nom en cours…')
    rerender(<ClipName name="corneille" onSave={vi.fn()} />)
    expect(field()).toHaveValue('corneille')
  })

  it('Entrée enregistre le nom tapé (sans espaces autour)', async () => {
    const onSave = vi.fn().mockResolvedValue('chat')
    render(<ClipName name="" onSave={onSave} />)
    fireEvent.change(field(), { target: { value: ' chat noir ' } })
    expect(field()).toHaveValue(' chat noir ')
    fireEvent.keyDown(field(), { key: 'Enter' })
    expect(onSave).toHaveBeenCalledWith('chat noir')
    await waitFor(() => expect(field()).toHaveValue(''))
  })

  it('un clic ailleurs enregistre ; un champ vidé retire le nom', async () => {
    const onSave = vi.fn().mockResolvedValue('')
    render(<ClipName name="pie" onSave={onSave} />)
    fireEvent.change(field(), { target: { value: '' } })
    fireEvent.blur(field())
    expect(onSave).toHaveBeenCalledWith('')
    await waitFor(() => expect(field()).toHaveValue('pie'))
  })

  it('inchangé ou annulé : rien n’est envoyé', () => {
    const onSave = vi.fn().mockResolvedValue('')
    render(<ClipName name="pie" onSave={onSave} />)
    fireEvent.blur(field())
    fireEvent.change(field(), { target: { value: 'pie ' } })
    fireEvent.keyDown(field(), { key: 'Enter' })
    fireEvent.change(field(), { target: { value: 'chat' } })
    fireEvent.keyDown(field(), { key: 'Escape' })
    expect(field()).toHaveValue('pie')
    fireEvent.keyDown(field(), { key: 'a' })
    expect(onSave).not.toHaveBeenCalled()
  })

  it('un enregistrement refusé rend l’ancien nom', async () => {
    const onSave = vi.fn().mockRejectedValue(new Error('x'))
    render(<ClipName name="pie" onSave={onSave} />)
    fireEvent.change(field(), { target: { value: 'chat' } })
    fireEvent.keyDown(field(), { key: 'Enter' })
    await waitFor(() => expect(field()).toHaveValue('pie'))
  })
})
