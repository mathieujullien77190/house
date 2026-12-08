import { useState, type MouseEvent } from 'react'
import {
  BG_CLASS,
  BODY_CLASS,
  BORDER_CLASS,
  DASH_SWATCH_CLASS,
  EMPTY_CLASS,
  GRID,
  GRID_CLASS,
  HEIGHT,
  LEGEND_CLASS,
  LEGEND_ITEM_CLASS,
  LINE_CLASS,
  PICK_DATE_CLASS,
  PICK_HINT,
  PICK_HINT_CLASS,
  PICK_LINE_CLASS,
  PICK_ROW_CLASS,
  PICK_SVG_CLASS,
  PICK_VALUE_CLASS,
  RIGHT_DASH,
  RIGHT_PAD_CLASS,
  RIGHT_SCALE_CLASS,
  RIGHT_TICK_CLASS,
  SCALE_CLASS,
  STROKE_CLASS,
  SVG_CLASS,
  SWATCH_CLASS,
  TICK_CLASS,
  TICKS,
  TIME_CLASS,
  WIDTH,
  WRAP_CLASS,
  ZOOM_BAR_CLASS,
  ZOOM_HINT,
  ZOOM_RESET_CLASS,
  ZOOM_RESET_LABEL,
  ZOOM_RIGHT_SCALE_CLASS,
  ZOOM_SCALE_CLASS,
  ZOOM_SVG_CLASS,
} from './constants'
import { barsOf, extentOf, formatEdge, formatPicked, formatTick, pathOf, valueAt, zoomedExtent } from './helpers'
import { useChartZoom } from './useChartZoom'
import type { ChartSeries, MultiLineChartProps } from './types'

const swatchOf = (series: ChartSeries): string => (series.axis === 'right' ? `${DASH_SWATCH_CLASS} ${BORDER_CLASS[series.tone]}` : `${SWATCH_CLASS} ${BG_CLASS[series.tone]}`)

/** Plusieurs courbes sur la même échelle, avec leur légende : le plus ancien à gauche, le plus récent à droite. */
const MultiLineChart = ({ series, unit = '', rightUnit = '', label, startLabel, endLabel, timeLabels, domain, emptyText, zoomable = false, zoomKey = '', pickable = false }: MultiLineChartProps) => {
  // L'instant du trait posé d'un clic (secondes) ; null : aucun.
  const [picked, setPicked] = useState<number | null>(null)
  const zoom = useChartZoom(zoomable, zoomKey)
  const leftSeries = series.filter((s) => s.axis !== 'right')
  const rightSeries = series.filter((s) => s.axis === 'right')
  const leftFull = extentOf(leftSeries, domain)
  const rightFull = extentOf(rightSeries, domain)
  // Sans courbe à gauche, celle de droite donne les bornes du temps.
  const full = leftFull ?? rightFull
  const extent = full ? zoomedExtent(leftFull ? leftSeries : rightSeries, full, zoom.view) : null
  const right = full && rightFull ? zoomedExtent(rightSeries, { ...full, minY: rightFull.minY, maxY: rightFull.maxY }, zoom.view) : null
  const pad = right ? ` ${RIGHT_PAD_CLASS}` : ''
  if (!extent) {
    return (
      <div className={WRAP_CLASS}>
        <p className={EMPTY_CLASS}>{emptyText}</p>
      </div>
    )
  }
  const pick = (event: MouseEvent<SVGSVGElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0) return
    const fraction = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width))
    setPicked(Math.round(extent.minX + fraction * (extent.maxX - extent.minX)))
  }
  const shownPick = pickable && picked !== null && picked >= extent.minX && picked <= extent.maxX ? picked : null
  return (
    <div className={WRAP_CLASS}>
      <div className={BODY_CLASS}>
        <div className={zoomable ? ZOOM_SCALE_CLASS : SCALE_CLASS} aria-hidden="true">
          {(leftFull ? TICKS : []).map((fraction) => (
            <span key={fraction} className={TICK_CLASS} style={{ top: `${(1 - fraction) * 100}%` }}>
              {formatTick(extent.minY + (extent.maxY - extent.minY) * fraction, unit)}
            </span>
          ))}
        </div>
        <svg {...zoom.handlers} onClick={pickable ? pick : undefined} className={`${zoomable ? ZOOM_SVG_CLASS : SVG_CLASS}${pickable ? ` ${PICK_SVG_CLASS}` : ''}`} viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" role="img" aria-label={label}>
          {GRID.map((fraction) => (
            <line key={fraction} x1={0} x2={WIDTH} y1={HEIGHT * fraction} y2={HEIGHT * fraction} strokeWidth={1} strokeDasharray="3 4" className={`${GRID_CLASS} [vector-effect:non-scaling-stroke]`} />
          ))}
          {series.map((s) =>
            s.axis === 'right' ? (
              right && s.points.length >= 2 ? <path key={s.id} d={pathOf(s, right)} strokeWidth={1.5} strokeLinejoin="round" strokeDasharray={RIGHT_DASH} className={`${LINE_CLASS} ${STROKE_CLASS[s.tone]}`} /> : null
            ) : s.bars ? (
              <path key={s.id} d={barsOf(s, extent)} strokeWidth={2} strokeOpacity={0.55} className={`${LINE_CLASS} ${STROKE_CLASS[s.tone]}`} />
            ) : s.points.length >= 2 ? (
              <path key={s.id} d={pathOf(s, extent)} strokeWidth={1.5} strokeLinejoin="round" className={`${LINE_CLASS} ${STROKE_CLASS[s.tone]}`} />
            ) : null,
          )}
          {shownPick !== null ? (
            <line x1={((shownPick - extent.minX) / (extent.maxX - extent.minX || 1)) * WIDTH} x2={((shownPick - extent.minX) / (extent.maxX - extent.minX || 1)) * WIDTH} y1={0} y2={HEIGHT} strokeWidth={1} className={PICK_LINE_CLASS} />
          ) : null}
        </svg>
        {right ? (
          <div className={zoomable ? ZOOM_RIGHT_SCALE_CLASS : RIGHT_SCALE_CLASS} aria-hidden="true">
            {TICKS.map((fraction) => (
              <span key={fraction} className={RIGHT_TICK_CLASS} style={{ top: `${(1 - fraction) * 100}%` }}>
                {formatTick(right.minY + (right.maxY - right.minY) * fraction, rightUnit)}
              </span>
            ))}
          </div>
        ) : null}
      </div>
      <div className={`${TIME_CLASS}${pad}`}>
        {zoom.zoomed ? (
          <>
            <span>{formatEdge(extent.minX, extent.maxX - extent.minX)}</span>
            <span>{formatEdge(extent.maxX, extent.maxX - extent.minX)}</span>
          </>
        ) : timeLabels ? (
          timeLabels.map((text, index) => <span key={`${index}-${text}`}>{text}</span>)
        ) : (
          <>
            <span>{startLabel}</span>
            <span>{endLabel}</span>
          </>
        )}
      </div>
      {shownPick !== null ? (
        <p className={PICK_ROW_CLASS}>
          <span className={PICK_DATE_CLASS}>{formatPicked(shownPick)}</span>
          {series.map((s) => {
            const value = valueAt(s, shownPick)
            return value === null ? null : (
              <span key={s.id} className={PICK_VALUE_CLASS}>
                <span className={swatchOf(s)} aria-hidden="true" />
                {formatTick(value, s.axis === 'right' ? rightUnit : unit)}
              </span>
            )
          })}
        </p>
      ) : pickable ? (
        <p className={PICK_HINT_CLASS}>{PICK_HINT}</p>
      ) : null}
      {zoomable ? (
        <div className={ZOOM_BAR_CLASS}>
          <span>{ZOOM_HINT}</span>
          {zoom.zoomed ? (
            <button type="button" className={ZOOM_RESET_CLASS} onClick={zoom.reset}>
              {ZOOM_RESET_LABEL}
            </button>
          ) : null}
        </div>
      ) : null}
      <ul className={LEGEND_CLASS}>
        {series.map((s) => (
          <li key={s.id} className={LEGEND_ITEM_CLASS}>
            <span className={swatchOf(s)} aria-hidden="true" />
            {s.label}
          </li>
        ))}
      </ul>
    </div>
  )
}

export default MultiLineChart
