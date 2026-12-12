import { useEffect, useState } from 'react'
import { fetchEvents, fetchSavedEvents } from '@/lib/api'
import { useHouse } from '@/lib/useHouse'
import { useMobile } from '@/lib/useMobile'
import { useReadClips } from '@/lib/useReadClips'
import { useTheme } from '@/lib/useTheme'
import { useAiUnread } from '@/lib/useAiUnread'
import { useIntrusionAlert } from '@/lib/useIntrusionAlert'
import { exitDemo, isDemo, isGithubPages } from '@/demo/env'
import type { EventRow, TabId } from '@/types'
import AppUI from './UI'
import { DEFAULT_TAB, DEMO_TABS, TABS } from './constants'

/** La WebApp : la clé, puis deux pages (caméras, API). */
const App = () => {
  const house = useHouse()
  const mobile = useMobile()
  const theme = useTheme()
  const [tab, setTab] = useState<TabId>(DEFAULT_TAB)
  const [aiFocus, setAiFocus] = useState(0)
  // La fenêtre du chat avec Claude (bouton de la barre ou bouton rond, ou celui d'une caméra) ; Échap la ferme.
  const [aiOpen, setAiOpen] = useState(false)
  useEffect(() => {
    if (!aiOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAiOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [aiOpen])
  // Les réponses, alertes des caméras et récaps pas encore vus sur cet appareil : la pastille du bouton de Claude ; tout est vu quand la fenêtre est ouverte.
  // Le fond rouge d'une intrusion (remise à zéro dans les réglages de House Sync).
  useIntrusionAlert(house.key, house.status === 'ready' && !isDemo())
  const aiUnread = useAiUnread(house.key, house.status === 'ready' && !isDemo(), aiOpen)
  // La caméra dont on voit le détail (avec sa frise) ; null : la mosaïque du direct de toutes les caméras.
  const [openCamera, setOpenCamera] = useState<string | null>(null)
  // Le clip à ouvrir avec la caméra (celui de la ligne cliquée dans la mosaïque) et les clips déjà ouverts sur cet appareil.
  const [openEvent, setOpenEvent] = useState<string | undefined>(undefined)
  const read = useReadClips(house.key, house.events)
  // Le clip demandé quand il est trop ancien pour les événements récents que la page relit (un clip sauvegardé, ouvert depuis son emoji sur la carte) : on le lit avec les clips sauvegardés.
  const [openRow, setOpenRow] = useState<EventRow | null>(null)
  const [openAt, setOpenAt] = useState<number | undefined>(undefined)
  const [openRate, setOpenRate] = useState<number | undefined>(undefined)
  const [openSound, setOpenSound] = useState(false)
  const openCameraWith = (camera: string | null, eventId?: string, at?: number, rate?: number, sound?: boolean) => {
    const show = (row: EventRow | null) => {
      setOpenRow(row)
      setOpenEvent(eventId)
      setOpenAt(at)
      setOpenRate(rate)
      setOpenSound(sound ?? false)
      setOpenCamera(camera)
    }
    if (!camera || !eventId || house.events.some((event) => event.id === eventId)) {
      show(null)
      return
    }
    // La carte d'une caméra se monte sur le clip : on attend de l'avoir pour ouvrir la page (sans lui, elle s'ouvrirait en direct).
    // Un clip ancien est cherché parmi les sauvegardés.
    const find = (list: EventRow[]) => list.find((event) => event.id === eventId) ?? null
    fetchSavedEvents(house.key)
      .then(find, () => null)
      // Un clip ancien non sauvegardé (un lien de l'onglet IA) : cherché parmi ceux de la caméra autour de son instant.
      .then((row) => row ?? (at === undefined ? null : fetchEvents(house.key, { camera, from: at - 600, to: at + 600 }).then(find, () => null)))
      .then(show)
  }
  const events = openRow && !house.events.some((event) => event.id === openRow.id) ? [...house.events, openRow] : house.events
  return (
    <AppUI
      status={house.status}
      message={house.message}
      apiKey={house.key}
      cameras={house.cameras}
      events={events}
      mobile={mobile}
      theme={theme.theme}
      onTheme={theme.toggle}
      tab={tab}
      openCamera={openCamera}
      openEvent={openEvent}
      openAt={openAt}
      openRate={openRate}
      openSound={openSound}
      isRead={read.isRead}
      onRead={read.markRead}
      // La démo n'ouvre pas la page d'une caméra : on reste sur la mosaïque.
      onOpenCamera={openCameraWith}
      demo={isDemo()}
      onQuitDemo={isGithubPages() ? undefined : exitDemo}
      tabs={isDemo() ? TABS.filter((entry) => DEMO_TABS.includes(entry.id)) : TABS}
      onTab={setTab}
      // La fenêtre s'ouvre par-dessus la caméra, qui reste ouverte.
      onAskAi={() => {
        setAiFocus((count) => count + 1)
        setAiOpen(true)
      }}
      aiFocus={aiFocus}
      aiOpen={aiOpen}
      onAiToggle={() => setAiOpen((open) => !open)}
      onAiClose={() => setAiOpen(false)}
      aiUnread={aiUnread}
      onConnect={house.connect}
    />
  )
}

export default App
