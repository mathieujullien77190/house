import type { CSSProperties } from 'react'
import type { Param, Value, Values } from '@/gallery/catalog'
import { DISPLAY_MODES, type DisplayMode } from '@/gallery/scene/displayMode'
import { CLASSES, SPEED } from './constants'
import { fill, shownValue } from './helpers'

interface Props {
  params: Param[]
  values: Values
  mode: DisplayMode
  animated: boolean
  playing: boolean
  speed: number
  busy: boolean
  failed: boolean
  onChange: (key: string, value: Value) => void
  onReset: () => void
  onMode: (mode: DisplayMode) => void
  onPlaying: () => void
  onSpeed: (speed: number) => void
  onDownload: () => void
}

const field = (param: Param, value: Value, onChange: Props['onChange']) => {
  if (param.kind === 'range') {
    return (
      <input
        type="range"
        className={CLASSES.range}
        min={param.min}
        max={param.max}
        step={param.step}
        value={value as number}
        style={{ '--p': fill(value as number, param.min, param.max) } as CSSProperties}
        onChange={(event) => onChange(param.key, Number(event.target.value))}
      />
    )
  }
  if (param.kind === 'color') return <input type="color" className={CLASSES.color} value={value as string} onChange={(event) => onChange(param.key, event.target.value)} />
  if (param.kind === 'toggle') return <input type="checkbox" className={CLASSES.toggle} checked={value as boolean} onChange={(event) => onChange(param.key, event.target.checked)} />
  return (
    <select className={CLASSES.select} value={value as string} onChange={(event) => onChange(param.key, event.target.value)}>
      {param.options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  )
}

const UI = ({ params, values, mode, animated, playing, speed, busy, failed, onChange, onReset, onMode, onPlaying, onSpeed, onDownload }: Props) => (
  <aside className={CLASSES.panel} aria-label="Réglages">
    <label className={CLASSES.label}>
      <span className={CLASSES.caption}>Affichage</span>
      <select className={CLASSES.select} value={mode} onChange={(event) => onMode(event.target.value as DisplayMode)}>
        {DISPLAY_MODES.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    </label>
    {params.map((param) => (
      <label key={param.key} className={CLASSES.label}>
        <span className={CLASSES.caption}>
          {param.label}
          {param.kind === 'range' && <span>{shownValue(values[param.key] as number)}</span>}
        </span>
        {field(param, values[param.key], onChange)}
      </label>
    ))}
    {animated && (
      <>
        <button type="button" className={CLASSES.button} onClick={onPlaying}>
          {playing ? 'Pause' : 'Lecture'}
        </button>
        <label className={CLASSES.label}>
          <span className={CLASSES.caption}>
            Vitesse<span>{shownValue(speed)}</span>
          </span>
          <input type="range" className={CLASSES.range} {...SPEED} value={speed} style={{ '--p': fill(speed, SPEED.min, SPEED.max) } as CSSProperties} onChange={(event) => onSpeed(Number(event.target.value))} />
        </label>
      </>
    )}
    {params.length > 0 && (
      <button type="button" className={CLASSES.button} onClick={onReset}>
        Réinitialiser
      </button>
    )}
    <button type="button" className={CLASSES.download} disabled={busy} onClick={onDownload}>
      {busy ? 'Préparation…' : 'Télécharger en .glb'}
    </button>
    {failed && <p className={CLASSES.error}>Le fichier n’a pas pu être préparé.</p>}
  </aside>
)

export default UI
