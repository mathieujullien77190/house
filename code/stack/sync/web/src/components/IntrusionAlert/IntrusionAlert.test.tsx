import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import IntrusionAlert from '@/components/IntrusionAlert'
import { stateText } from './helpers'

describe('stateText', () => {
  it('aucune intrusion, ou la date de la dernière', () => {
    expect(stateText(null)).toBe('Aucune intrusion : le fond est normal.')
    expect(stateText(1_700_000_000)).toContain('Intrusion le')
    expect(stateText(1_700_000_000)).toContain('le fond est rouge')
  })
})

describe('IntrusionAlert', () => {
  it('sans intrusion : le bouton est grisé', () => {
    render(<IntrusionAlert since={null} onReset={vi.fn()} />)
    expect(screen.getByText('Aucune intrusion : le fond est normal.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Remettre le fond à zéro' })).toHaveProperty('disabled', true)
  })

  it('après une intrusion : la date, et le bouton remet à zéro', () => {
    const onReset = vi.fn()
    render(<IntrusionAlert since={1_700_000_000} onReset={onReset} />)
    expect(screen.getByText(/Intrusion le/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remettre le fond à zéro' }))
    expect(onReset).toHaveBeenCalledTimes(1)
  })
})
