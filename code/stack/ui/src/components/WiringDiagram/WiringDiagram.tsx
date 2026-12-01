import {
  LINE_STEP,
  NOTE_CLASS,
  PART_CLASS,
  PART_LINE_CLASS,
  PART_TITLE_CLASS,
  PIN_CLASS,
  PIN_FILL,
  PIN_LABEL_CLASS,
  PIN_LABEL_GAP,
  PIN_RADIUS,
  SCROLL_CLASS,
  SVG_CLASS,
  TITLE_OFFSET,
  WIRE_CLASS,
  WIRE_STROKE,
} from './constants'
import type { WiringDiagramProps } from './types'

/** Un schéma de câblage (SVG) décrit par des données : les fils d'abord, puis les pièces, puis les broches par-dessus. */
const WiringDiagram = ({ view }: WiringDiagramProps) => {
  const { notes = [] } = view
  return (
    <div className={SCROLL_CLASS}>
      <svg viewBox={view.viewBox} role="img" aria-label={view.ariaLabel} className={SVG_CLASS}>
        {view.wires.map((wire) => (
          <polyline key={wire.id} points={wire.points} className={`${WIRE_CLASS} ${WIRE_STROKE[wire.color]}`}>
            <title>{wire.label}</title>
          </polyline>
        ))}

        {view.parts.map((part) => (
          <g key={part.id}>
            <rect x={part.x} y={part.y} width={part.w} height={part.h} rx={8} className={PART_CLASS[part.tone]} />
            <text x={part.x + part.w / 2} y={part.y + TITLE_OFFSET} textAnchor="middle" className={PART_TITLE_CLASS}>
              {part.title}
            </text>
            {(part.lines ?? []).map((line, i) => (
              <text key={line} x={part.x + part.w / 2} y={part.y + TITLE_OFFSET + (i + 1) * LINE_STEP} textAnchor="middle" className={PART_LINE_CLASS}>
                {line}
              </text>
            ))}
          </g>
        ))}

        {view.pins.map((pin) => (
          <g key={pin.id}>
            <circle cx={pin.x} cy={pin.y} r={PIN_RADIUS} className={`${PIN_CLASS} ${PIN_FILL[pin.color]}`} />
            <text
              x={pin.side === 'right' ? pin.x + PIN_LABEL_GAP : pin.x - PIN_LABEL_GAP}
              y={pin.y + 4}
              textAnchor={pin.side === 'right' ? 'start' : 'end'}
              className={PIN_LABEL_CLASS}
            >
              {pin.label}
            </text>
          </g>
        ))}

        {notes.map((note) => (
          <text key={note.id} x={note.x} y={note.y} textAnchor={note.anchor ?? 'start'} className={NOTE_CLASS}>
            {note.text}
          </text>
        ))}
      </svg>
    </div>
  )
}

export default WiringDiagram
