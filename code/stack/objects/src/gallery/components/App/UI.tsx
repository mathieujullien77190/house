import type { Entry, Param, Value, Values } from '@/gallery/catalog'
import type { DisplayMode } from '@/gallery/scene/displayMode'
import Controls from '@/gallery/components/Controls'
import ObjectList from '@/gallery/components/ObjectList'
import Viewer from '@/gallery/components/Viewer'
import { CLASSES } from './constants'
import type { Category } from './types'

interface Props {
  categories: Category[]
  entry: Entry
  values: Values
  params: Param[]
  animated: boolean
  mode: DisplayMode
  playing: boolean
  speed: number
  busy: boolean
  failed: boolean
  onSelect: (id: string) => void
  onChange: (key: string, value: Value) => void
  onReset: () => void
  onMode: (mode: DisplayMode) => void
  onPlaying: () => void
  onSpeed: (speed: number) => void
  onDownload: () => void
}

const UI = ({ categories, entry, values, params, animated, mode, playing, speed, busy, failed, onSelect, onChange, onReset, onMode, onPlaying, onSpeed, onDownload }: Props) => (
  <div className={CLASSES.page}>
    <header className={CLASSES.header}>
      <h1 className={CLASSES.title}>Objets 3D de la maison</h1>
    </header>
    <div className={CLASSES.body}>
      <ObjectList categories={categories} selected={entry.id} onSelect={onSelect} />
      <main className={CLASSES.main}>
        <h2 className={CLASSES.name}>{entry.name}</h2>
        <Viewer entry={entry} values={values} mode={mode} playing={playing} speed={speed} />
      </main>
      <Controls
        params={params}
        values={values}
        mode={mode}
        animated={animated}
        playing={playing}
        speed={speed}
        busy={busy}
        failed={failed}
        onChange={onChange}
        onReset={onReset}
        onMode={onMode}
        onPlaying={onPlaying}
        onSpeed={onSpeed}
        onDownload={onDownload}
      />
    </div>
  </div>
)

export default UI
