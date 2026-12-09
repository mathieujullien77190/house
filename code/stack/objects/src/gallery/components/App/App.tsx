import { useState } from 'react'
import { CATALOG, valuesOf, type Value, type Values } from '@/gallery/catalog'
import { download, exportGlb } from '@/gallery/scene/exportGlb'
import type { DisplayMode } from '@/gallery/scene/displayMode'
import { categoriesOf } from './helpers'
import UI from './UI'

const CATEGORIES = categoriesOf(CATALOG)
/** Le rayon dont les objets sont animés : leur lecture se règle. */
const ANIMATED = 'Animaux'

const App = () => {
  const [id, setId] = useState(CATALOG[0].id)
  const [chosen, setChosen] = useState<Record<string, Values>>({})
  const [mode, setMode] = useState<DisplayMode>('textured')
  const [playing, setPlaying] = useState(true)
  const [speed, setSpeed] = useState(1)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  const entry = CATALOG.find((item) => item.id === id)!
  const values = valuesOf(entry, chosen[id])

  const change = (key: string, value: Value) => setChosen((all) => ({ ...all, [id]: { ...all[id], [key]: value } }))
  const reset = () => setChosen((all) => ({ ...all, [id]: {} }))
  const select = (next: string) => {
    setId(next)
    setFailed(false)
  }
  const save = async () => {
    setBusy(true)
    setFailed(false)
    try {
      download(`${id}.glb`, await exportGlb(entry, values, mode))
    } catch {
      setFailed(true)
    }
    setBusy(false)
  }

  return (
    <UI
      categories={CATEGORIES}
      entry={entry}
      values={values}
      params={entry.params(values)}
      animated={entry.category === ANIMATED}
      mode={mode}
      playing={playing}
      speed={speed}
      busy={busy}
      failed={failed}
      onSelect={select}
      onChange={change}
      onReset={reset}
      onMode={setMode}
      onPlaying={() => setPlaying((on) => !on)}
      onSpeed={setSpeed}
      onDownload={() => void save()}
    />
  )
}

export default App
