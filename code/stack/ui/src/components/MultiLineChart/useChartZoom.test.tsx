import { fireEvent, render, screen } from '@testing-library/react'
import { useChartZoom } from './useChartZoom'

/** Une zone de 300 px de large qui montre la fenêtre du zoom dans ses attributs. */
const Probe = ({ enabled = true, resetKey }: { enabled?: boolean; resetKey?: string }) => {
  const zoom = useChartZoom(enabled, resetKey)
  return (
    <>
      <svg {...zoom.handlers} role="img" aria-label="zone" data-start={zoom.view.start.toFixed(3)} data-span={zoom.view.span.toFixed(3)} data-zoomed={String(zoom.zoomed)} />
      <button type="button" onClick={zoom.reset}>
        retour
      </button>
    </>
  )
}

const rectOf = (width: number): DOMRect => ({ left: 0, top: 0, right: width, bottom: 100, width, height: 100, x: 0, y: 0, toJSON: () => ({}) })

const zone = (width = 300): HTMLElement => {
  const svg = screen.getByRole('img', { name: 'zone' })
  svg.getBoundingClientRect = () => rectOf(width)
  return svg
}

const view = (): { start: string | null; span: string | null } => {
  const svg = screen.getByRole('img', { name: 'zone' })
  return { start: svg.getAttribute('data-start'), span: svg.getAttribute('data-span') }
}

const FULL = { start: '0.000', span: '1.000' }

const down = (svg: HTMLElement, pointerId: number, clientX: number) => fireEvent.pointerDown(svg, { pointerId, clientX })
const move = (svg: HTMLElement, pointerId: number, clientX: number) => fireEvent.pointerMove(svg, { pointerId, clientX })
const up = (svg: HTMLElement, pointerId: number, clientX: number) => fireEvent.pointerUp(svg, { pointerId, clientX })

/** Un toucher bref au même endroit, à l'instant `at` (ms). */
const tap = (svg: HTMLElement, clock: { now: number }, at: number, clientX: number) => {
  clock.now = at
  down(svg, 1, clientX)
  clock.now = at + 50
  up(svg, 1, clientX)
}

const fakeClock = (): { now: number } => {
  const clock = { now: 1000 }
  vi.spyOn(Date, 'now').mockImplementation(() => clock.now)
  return clock
}

describe('useChartZoom', () => {
  it('coupé : ni geste ni molette, la vue reste entière', () => {
    render(<Probe enabled={false} />)
    const svg = zone()
    down(svg, 1, 100)
    down(svg, 2, 200)
    move(svg, 1, 50)
    expect(fireEvent.wheel(svg, { deltaY: -1000, clientX: 150 })).toBe(true)
    expect(view()).toEqual(FULL)
    expect(svg).toHaveAttribute('data-zoomed', 'false')
  })

  it('la molette zoome autour du pointeur sans faire défiler la page, jusqu’à la fenêtre la plus étroite, puis revient à la vue entière', () => {
    render(<Probe />)
    const svg = zone()
    // La molette est retenue (preventDefault) : fireEvent rend faux.
    expect(fireEvent.wheel(svg, { deltaY: -1000, clientX: 150 })).toBe(false)
    expect(view()).toEqual({ start: '0.388', span: '0.223' })
    expect(svg).toHaveAttribute('data-zoomed', 'true')
    fireEvent.wheel(svg, { deltaY: -100000, clientX: 150 })
    expect(view().span).toBe('0.020')
    fireEvent.wheel(svg, { deltaY: 100000, clientX: 150 })
    expect(view()).toEqual(FULL)
  })

  it('une zone sans largeur : la molette zoome depuis le bord gauche', () => {
    render(<Probe />)
    const svg = zone(0)
    fireEvent.wheel(svg, { deltaY: -1000, clientX: 150 })
    expect(view()).toEqual({ start: '0.000', span: '0.223' })
  })

  it('un doigt ne déplace pas un graphique entier ; un pointeur inconnu est ignoré', () => {
    render(<Probe />)
    const svg = zone()
    move(svg, 7, 50)
    down(svg, 1, 150)
    move(svg, 1, 60)
    expect(view()).toEqual(FULL)
  })

  it('deux doigts qui s’écartent zooment ; le doigt qui reste déplace la fenêtre, bornée à l’étendue', () => {
    render(<Probe />)
    const svg = zone()
    svg.setPointerCapture = vi.fn()
    down(svg, 1, 100)
    down(svg, 2, 200)
    expect(svg.setPointerCapture).toHaveBeenCalledWith(2)
    move(svg, 1, 50)
    expect(view()).toEqual({ start: '0.222', span: '0.667' })
    move(svg, 2, 250)
    expect(view()).toEqual({ start: '0.250', span: '0.500' })
    // Un doigt levé : l'autre déplace, sans saut.
    up(svg, 2, 250)
    expect(view()).toEqual({ start: '0.250', span: '0.500' })
    move(svg, 1, 0)
    expect(view()).toEqual({ start: '0.333', span: '0.500' })
    move(svg, 1, 300)
    expect(view()).toEqual({ start: '0.000', span: '0.500' })
    up(svg, 1, 300)
    move(svg, 1, 150)
    expect(view()).toEqual({ start: '0.000', span: '0.500' })
  })

  it('deux doigts au même endroit ne changent pas la largeur de la fenêtre', () => {
    render(<Probe />)
    const svg = zone()
    // Posés au même endroit : pas d'écart de départ.
    down(svg, 1, 100)
    down(svg, 2, 100)
    move(svg, 2, 250)
    expect(view()).toEqual(FULL)
    up(svg, 1, 100)
    up(svg, 2, 250)
    // Posés écartés puis réunis : pas d'écart d'arrivée.
    down(svg, 1, 100)
    down(svg, 2, 200)
    move(svg, 2, 100)
    expect(view()).toEqual(FULL)
  })

  it('un double toucher zoome sur le point touché, un autre revient à la vue entière', () => {
    const clock = fakeClock()
    render(<Probe />)
    const svg = zone()
    tap(svg, clock, 1000, 150)
    expect(view()).toEqual(FULL)
    tap(svg, clock, 1100, 150)
    expect(view()).toEqual({ start: '0.375', span: '0.250' })
    tap(svg, clock, 2000, 150)
    tap(svg, clock, 2100, 150)
    expect(view()).toEqual(FULL)
  })

  it('ne sont pas un double toucher : deux touchers trop espacés, trop éloignés, un appui long, un doigt qui glisse, un geste annulé', () => {
    const clock = fakeClock()
    render(<Probe />)
    const svg = zone()
    // Trop espacés dans le temps.
    tap(svg, clock, 1000, 150)
    tap(svg, clock, 2000, 150)
    // Trop éloignés.
    tap(svg, clock, 2100, 250)
    // Un appui long, puis un toucher.
    clock.now = 5000
    down(svg, 1, 150)
    clock.now = 5400
    up(svg, 1, 150)
    tap(svg, clock, 5450, 150)
    // Un doigt qui glisse, puis un toucher.
    clock.now = 7000
    down(svg, 1, 150)
    up(svg, 1, 200)
    tap(svg, clock, 7050, 200)
    // Un geste annulé, puis un toucher.
    clock.now = 9000
    down(svg, 1, 150)
    fireEvent.pointerCancel(svg, { pointerId: 1, clientX: 150 })
    tap(svg, clock, 9050, 150)
    expect(view()).toEqual(FULL)
  })

  it('« retour » et un changement de clé reviennent à la vue entière', () => {
    const { rerender } = render(<Probe resetKey="jour" />)
    const svg = zone()
    fireEvent.wheel(svg, { deltaY: -1000, clientX: 150 })
    expect(view().span).toBe('0.223')
    fireEvent.click(screen.getByRole('button', { name: 'retour' }))
    expect(view()).toEqual(FULL)
    fireEvent.wheel(svg, { deltaY: -1000, clientX: 150 })
    rerender(<Probe resetKey="jour" />)
    expect(view().span).toBe('0.223')
    rerender(<Probe resetKey="semaine" />)
    expect(view()).toEqual(FULL)
  })
})
