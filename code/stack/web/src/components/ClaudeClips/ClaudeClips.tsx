import { useEffect, useState } from 'react'
import { fetchClaudeEvents, setClaudeDecision } from '@/lib/api'
import type { EventRow } from '@/types'
import ClaudeClipsUI from './UI'
import type { ClaudeClipsProps } from './types'

/** Les clips où le Claude du mini PC a vu quelque chose (humain, oiseau, chat, autre animal, autre), pas encore jugés : sous les clips sauvegardés, onglet Caméras. */
const ClaudeClips = ({ apiKey, onOpenCamera }: ClaudeClipsProps) => {
  // Vide tant que la liste n'est pas lue : la section ne s'affiche pas.
  const [events, setEvents] = useState<EventRow[]>([])
  const [durations, setDurations] = useState<Record<string, number>>({})
  const [failed, setFailed] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    fetchClaudeEvents(apiKey).then(
      (list) => {
        if (!cancelled) setEvents(list)
      },
      () => undefined,
    )
    return () => {
      cancelled = true
    }
  }, [apiKey])

  // Garder ou jeter : le clip quitte la liste dès que l'API a répondu ; un échec le laisse, avec un message.
  const decide = (id: string, decision: 'keep' | 'drop') => {
    setFailed((current) => new Set([...current].filter((other) => other !== id)))
    setClaudeDecision(apiKey, id, decision).then(
      () => setEvents((current) => current.filter((event) => event.id !== id)),
      () => setFailed((current) => new Set([...current, id])),
    )
  }
  return (
    <ClaudeClipsUI
      events={events}
      durations={durations}
      onDuration={(id, seconds) => setDurations((current) => (current[id] === seconds ? current : { ...current, [id]: seconds }))}
      failed={failed}
      onOpen={(id) => {
        const clicked = events.find((event) => event.id === id)
        if (onOpenCamera && clicked) onOpenCamera(clicked.camera, clicked.id)
      }}
      onDecide={decide}
    />
  )
}

export default ClaudeClips
