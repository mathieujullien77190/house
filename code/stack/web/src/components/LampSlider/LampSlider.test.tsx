import { act, fireEvent, render, screen } from '@testing-library/react'
import { flush } from '@/test/fetch'
import type { HueLight } from '@/types'
import LampSlider from './LampSlider'
import { SLIDER_LABEL } from './constants'

const lamp: HueLight = { id: '26', name: 'P', on: true, bri: 127, reachable: true }

describe('LampSlider', () => {
  it('montre l’intensité de la lampe, au maximum sans valeur', () => {
    const { rerender } = render(<LampSlider lamp={lamp} onBrightness={vi.fn()} />)
    expect(screen.getByText('50 %')).toBeInTheDocument()
    rerender(<LampSlider lamp={{ ...lamp, bri: null }} onBrightness={vi.fn()} />)
    expect(screen.getByText('100 %')).toBeInTheDocument()
  })
  it('le pont n’est appelé qu’au relâchement (pointeur ou clavier) ; le brouillon tient jusqu’à sa réponse', async () => {
    const onBrightness = vi.fn(() => Promise.resolve())
    render(<LampSlider lamp={lamp} onBrightness={onBrightness} />)
    const slider = screen.getByRole('slider', { name: SLIDER_LABEL })
    fireEvent.pointerDown(slider)
    fireEvent.change(slider, { target: { value: '20' } })
    expect(screen.getByText('20 %')).toBeInTheDocument()
    expect(onBrightness).not.toHaveBeenCalled()
    fireEvent.pointerUp(slider)
    expect(onBrightness).toHaveBeenCalledWith(51)
    await act(flush)
    expect(screen.getByText('50 %')).toBeInTheDocument()
    fireEvent.change(slider, { target: { value: '100' } })
    fireEvent.keyUp(slider, { key: 'End' })
    expect(onBrightness).toHaveBeenLastCalledWith(254)
    await act(flush)
  })
})
