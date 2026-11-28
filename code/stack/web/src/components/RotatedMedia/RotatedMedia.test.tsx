import { render, screen } from '@testing-library/react'
import RotatedMedia from './RotatedMedia'

describe('RotatedMedia', () => {
  it('sans rotation, rend le média tel quel', () => {
    const { container } = render(
      <RotatedMedia turned={false} overlay={<i>sur</i>}>
        <b>média</b>
      </RotatedMedia>,
    )
    expect(container.innerHTML).toBe('<b>média</b>')
  })
  it('tourné : un cadre repérable, le média couché et la surcouche droite', () => {
    const { container } = render(
      <RotatedMedia turned overlay={<i>sur</i>}>
        <b>média</b>
      </RotatedMedia>,
    )
    expect(container.querySelector('[data-rotated-frame]')).not.toBeNull()
    expect(screen.getByText('média')).toBeInTheDocument()
    expect(screen.getByText('sur')).toBeInTheDocument()
  })
})

describe('RotatedMedia : portrait droit', () => {
  it('`straight` : un cadre en portrait repérable, rien n’est tourné, la surcouche suit', () => {
    const { container } = render(
      <RotatedMedia turned={false} straight overlay={<i>sur</i>}>
        <b>média</b>
      </RotatedMedia>,
    )
    const frame = container.querySelector('[data-straight-frame]') as HTMLElement
    expect(frame).not.toBeNull()
    expect(frame.className).toContain('aspect-[9/16]')
    expect(container.querySelector('[data-rotated-frame]')).toBeNull()
    expect(screen.getByText('média')).toBeInTheDocument()
    expect(screen.getByText('sur')).toBeInTheDocument()
  })
})
