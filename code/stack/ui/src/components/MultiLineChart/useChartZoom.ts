// Le zoom au doigt d'un graphique, comme sur les vidéos mais dans le seul sens du temps : deux doigts pincent (et déplacent), un doigt déplace un graphique
// déjà zoomé, un double toucher zoome sur le point touché ou revient à la vue entière ; à la souris, la molette zoome autour du pointeur et le glisser déplace.
// La vue est une fenêtre sur l'échelle horizontale : `start` et `span` en fractions de l'étendue complète (0 à 1). Le graphique est redessiné dans cette
// fenêtre (pas grossi en image) : la courbe reste nette et l'échelle verticale se resserre sur ce qui est visible.
import { useEffect, useRef, useState, type PointerEvent } from 'react'

export interface ChartView {
  start: number
  span: number
}

const FULL: ChartView = { start: 0, span: 1 }
/** La fenêtre la plus étroite : un cinquantième de l'étendue. */
const MIN_SPAN = 1 / 50
const DOUBLE_TAP_SPAN = 1 / 4
const DOUBLE_TAP_MS = 300
const TAP_MS = 250
/** Un toucher ne bouge pas de plus que cette fraction de la largeur. */
const TAP_MOVE = 0.03
const WHEEL_SPEED = 0.0015

const limit = (view: ChartView): ChartView => {
  const span = Math.min(1, Math.max(MIN_SPAN, view.span))
  return span >= 1 ? FULL : { span, start: Math.min(1 - span, Math.max(0, view.start)) }
}

/** La position horizontale d'un pointeur dans la zone, de 0 (bord gauche) à 1 (bord droit). */
const fractionOf = (element: Element, clientX: number): number => {
  const rect = element.getBoundingClientRect()
  return rect.width > 0 ? Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)) : 0
}

interface Anchor {
  data: number
  span: number
  distance: number
}

/** Aucun doigt posé : l'ancre n'est pas lue (un déplacement sans doigt connu est ignoré). */
const IDLE: Anchor = { data: 0, span: 1, distance: 0 }

interface Gesture {
  /** Le point de l'échelle (fraction de l'étendue complète) sous le milieu des doigts, la fenêtre et l'écart des doigts au début du geste. */
  anchor: Anchor
  tapStart: { x: number; at: number } | null
  lastTap: { x: number; at: number } | null
}

/** `enabled` : le zoom est permis ; `resetKey` : un changement (autre période, autres données) revient à la vue entière. */
export const useChartZoom = (enabled: boolean, resetKey = '') => {
  const [view, setView] = useState<ChartView>(FULL)
  const [seenKey, setSeenKey] = useState(resetKey)
  if (seenKey !== resetKey) {
    setSeenKey(resetKey)
    setView(FULL)
  }
  const [pointers] = useState(() => new Map<number, number>())
  const gestureRef = useRef<Gesture>({ anchor: IDLE, tapStart: null, lastTap: null })
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  })

  // La molette : écouteur natif non passif, sinon la page défile en même temps.
  const [zone, setZone] = useState<SVGSVGElement | null>(null)
  useEffect(() => {
    if (!enabled || !zone) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const x = fractionOf(zone, event.clientX)
      const current = viewRef.current
      const span = current.span * Math.exp(event.deltaY * WHEEL_SPEED)
      setView(limit({ span: Math.min(1, Math.max(MIN_SPAN, span)), start: current.start + x * current.span - x * Math.min(1, Math.max(MIN_SPAN, span)) }))
    }
    zone.addEventListener('wheel', onWheel, { passive: false })
    return () => zone.removeEventListener('wheel', onWheel)
  }, [enabled, zone])

  // Les doigts ont changé : le geste repart de là où ils sont, sans saut.
  const begin = (current: ChartView) => {
    const points = [...pointers.values()]
    if (points.length === 0) {
      gestureRef.current.anchor = IDLE
      return
    }
    const middle = points.reduce((sum, x) => sum + x, 0) / points.length
    const [a, b] = points
    gestureRef.current.anchor = { data: current.start + middle * current.span, span: current.span, distance: a !== undefined && b !== undefined ? Math.abs(a - b) : 0 }
  }

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    const x = fractionOf(event.currentTarget, event.clientX)
    pointers.set(event.pointerId, x)
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // sans capture, le geste continue tant que le doigt reste sur la zone
    }
    gestureRef.current.tapStart = pointers.size === 1 ? { x, at: Date.now() } : null
    begin(view)
  }

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    if (!pointers.has(event.pointerId)) return
    pointers.set(event.pointerId, fractionOf(event.currentTarget, event.clientX))
    const { anchor } = gestureRef.current
    const points = [...pointers.values()]
    const [a, b] = points
    const distance = a !== undefined && b !== undefined ? Math.abs(a - b) : 0
    // Deux doigts : l'écart règle la largeur de la fenêtre ; un doigt : il ne déplace qu'un graphique déjà zoomé.
    if (points.length < 2 && anchor.span >= 1) return
    const span = points.length >= 2 && anchor.distance > 0 && distance > 0 ? Math.min(1, Math.max(MIN_SPAN, (anchor.span * anchor.distance) / distance)) : anchor.span
    const middle = points.reduce((sum, x) => sum + x, 0) / points.length
    setView(limit({ span, start: anchor.data - middle * span }))
  }

  const release = (event: PointerEvent<SVGSVGElement>, canTap: boolean) => {
    const x = fractionOf(event.currentTarget, event.clientX)
    pointers.delete(event.pointerId)
    const gesture = gestureRef.current
    const { tapStart, lastTap } = gesture
    gesture.tapStart = null
    const tapped = canTap && tapStart !== null && pointers.size === 0 && Date.now() - tapStart.at < TAP_MS && Math.abs(x - tapStart.x) < TAP_MOVE
    if (tapped && lastTap && Date.now() - lastTap.at < DOUBLE_TAP_MS && Math.abs(x - lastTap.x) < 4 * TAP_MOVE) {
      // Double toucher : retour à la vue entière, ou zoom sur le point touché.
      gesture.lastTap = null
      gesture.anchor = IDLE
      pointers.clear()
      setView(view.span < 1 ? FULL : limit({ span: DOUBLE_TAP_SPAN, start: x - x * DOUBLE_TAP_SPAN }))
      return
    }
    gesture.lastTap = tapped ? { x, at: Date.now() } : null
    begin(view)
  }

  return {
    view,
    zoomed: view.span < 1,
    reset: () => setView(FULL),
    handlers: enabled
      ? {
          ref: setZone,
          onPointerDown,
          onPointerMove,
          onPointerUp: (event: PointerEvent<SVGSVGElement>) => release(event, true),
          onPointerCancel: (event: PointerEvent<SVGSVGElement>) => release(event, false),
        }
      : {},
  }
}
