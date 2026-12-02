import { fireEvent, render, screen } from '@testing-library/react'
import KeyForm from './KeyForm'

const reload = vi.fn()

describe('KeyForm', () => {
  it('envoie la clé saisie puis vide le champ', () => {
    const onSubmit = vi.fn()
    render(<KeyForm busy={false} onSubmit={onSubmit} />)
    const input = document.querySelector('input') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'secret' } })
    fireEvent.submit(input.closest('form') as HTMLFormElement)
    expect(onSubmit).toHaveBeenCalledWith('secret')
    expect(input.value).toBe('')
  })
  it('n’envoie rien si le champ est vide', () => {
    const onSubmit = vi.fn()
    render(<KeyForm busy={false} onSubmit={onSubmit} />)
    fireEvent.submit(document.querySelector('form') as HTMLFormElement)
    expect(onSubmit).not.toHaveBeenCalled()
  })
  it('« Voir la démo » garde le choix et recharge la page', () => {
    vi.stubGlobal('location', { hostname: 'localhost', search: '', reload })
    render(<KeyForm busy={false} onSubmit={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Voir la démo' }))
    expect(localStorage.getItem('house-demo')).toBe('1')
    expect(reload).toHaveBeenCalledTimes(1)
  })
  it('sur GitHub Pages, pas de « Voir la démo » (c’est déjà la démo)', () => {
    vi.stubGlobal('location', { hostname: 'mathieujullien77190.github.io', search: '' })
    render(<KeyForm busy={false} onSubmit={vi.fn()} />)
    expect(screen.queryByRole('button', { name: 'Voir la démo' })).toBeNull()
  })
  it('désactive le champ pendant la vérification', () => {
    render(<KeyForm busy onSubmit={vi.fn()} />)
    expect(document.querySelector('input')).toBeDisabled()
    expect(screen.getByRole('button', { name: 'Voir la démo' })).toBeDisabled()
    expect(screen.getByText(/La clé de House API/)).toBeInTheDocument()
  })
})
