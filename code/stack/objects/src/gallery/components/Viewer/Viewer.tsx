import { useEffect, useRef, useState } from 'react'
import type { Entry, Values } from '@/gallery/catalog'
import { applyMode, MATRIX_BACKGROUND, type DisplayMode } from '@/gallery/scene/displayMode'
import { createViewer, type Viewer as Scene } from '@/gallery/scene/viewer'
import { sizeText } from './helpers'
import UI from './UI'

interface Props {
  entry: Entry
  values: Values
  mode: DisplayMode
  playing: boolean
  speed: number
}

const Viewer = ({ entry, values, mode, playing, speed }: Props) => {
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<Scene | null>(null)
  const shown = useRef('')
  const [size, setSize] = useState('')
  const [broken, setBroken] = useState(false)
  // Les valeurs changent d'objet à chaque rendu : leur texte dit si elles ont changé.
  const settings = JSON.stringify(values)

  useEffect(() => {
    try {
      scene.current = createViewer(host.current!)
    } catch {
      // (Hors de l’effet lui-même : l’état change au tour suivant.)
      queueMicrotask(() => setBroken(true))
    }
    return () => {
      scene.current?.dispose()
      scene.current = null
      shown.current = ''
    }
  }, [])

  useEffect(() => {
    if (!scene.current) return
    const { object, play } = entry.build(JSON.parse(settings) as Values)
    applyMode(object, mode, entry.category === 'Domotique')
    host.current!.style.background = mode === 'matrix' ? MATRIX_BACKGROUND : ''
    const measured = scene.current.show(object, shown.current !== entry.id, play)
    shown.current = entry.id
    setSize(sizeText(measured.x, measured.y, measured.z))
  }, [entry, settings, mode])

  useEffect(() => {
    scene.current?.pace(playing ? speed : 0)
  }, [playing, speed])

  return <UI host={host} size={size} broken={broken} />
}

export default Viewer
