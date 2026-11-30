// L'état de la WebApp : la clé, sa vérification, puis les caméras et les événements, ceux-ci relus chaque seconde dans la lecture partagée de `/events` (`eventsPoll`, avec la vue 3D),
// arrêtée quand la page est cachée. Une réponse identique ne refait pas le rendu.
import { useCallback, useEffect, useState } from 'react'
import { checkKey, clearStoredKey, fetchEvents, fetchLive, isKeyRefused } from './api'
import { eventsPoll } from './polls'
import { usePoll } from './sharedPoll'
import type { Camera, EventRow } from '@/types'

export const EVENTS_REFRESH_MS = 1_000

export type Status = 'locked' | 'checking' | 'ready'

export interface HouseState {
  status: Status
  /** Message d'erreur ou d'information, vide quand tout va bien. */
  message: string
  cameras: Camera[]
  events: EventRow[]
  key: string
  connect: (key: string) => void
  forget: () => void
}

const NO_EVENTS: EventRow[] = []

const errorMessage = (error: unknown): string => (error instanceof Error ? error.message : String(error))

const toCameras = (live: { camera: string; orientation?: Camera['orientation']; rain?: Camera['rain']; eyes?: number; motion?: boolean }[]): Camera[] =>
  live.map(({ camera, orientation, rain, eyes, motion }) => ({
    name: camera,
    orientation: orientation === 'portrait' || orientation === 'upright' ? orientation : 'landscape',
    rain: rain === 'rain' || rain === 'heavy' || rain === 'fog' || rain === 'wind' ? rain : 'off',
    eyes: eyes === 1,
    motion: motion === true,
  }))

export const useHouse = (): HouseState => {
  // Au départ pas de clé : on essaie la session par cookie ; sinon la page demande la clé.
  const [key, setKey] = useState('')
  const [status, setStatus] = useState<Status>('checking')
  const [message, setMessage] = useState('')
  const [cameras, setCameras] = useState<Camera[]>([])
  const ready = status === 'ready'
  const { data, error } = usePoll(eventsPoll, key, EVENTS_REFRESH_MS, ready)
  // Prête, la lecture partagée a déjà les événements de la vérification (`eventsPoll.set`).
  const events = ready && data ? data : NO_EVENTS

  const forget = useCallback(() => {
    // Ferme aussi la session (cookie) qui autorise le direct.
    fetch('/logout').catch(() => undefined)
    setKey('')
    setCameras([])
    setStatus('locked')
    setMessage('')
  }, [])

  const connect = useCallback((next: string) => {
    setKey(next)
    setStatus('checking')
    setMessage('')
  }, [])

  // Efface la clé que les anciennes versions gardaient dans l'onglet : la session est maintenant un cookie.
  useEffect(() => clearStoredKey(), [])

  // Vérifie la clé puis charge les caméras ; une clé refusée est oubliée.
  useEffect(() => {
    if (status !== 'checking') return
    let cancelled = false
    const run = async () => {
      try {
        await checkKey(key)
        const [live, rows] = await Promise.all([fetchLive(key), fetchEvents(key)])
        if (cancelled) return
        setCameras(toCameras(live))
        eventsPoll.set(key, () => rows)
        setStatus('ready')
      } catch (error) {
        if (cancelled) return
        // Sans clé saisie, un refus veut seulement dire qu'il n'y a pas (ou plus) de session : pas de message.
        setMessage(key || !isKeyRefused(error) ? errorMessage(error) : '')
        if (isKeyRefused(error)) setKey('')
        setStatus('locked')
      }
    }
    run()
    return () => {
      cancelled = true
    }
  }, [status, key])

  // Une lecture des événements refusée (clé ou session tombée) : la clé est oubliée. `forget` efface le message : on l'écrit après, pour que « clé refusée » reste visible.
  useEffect(() => {
    if (!ready) return
    return eventsPoll.subscribe(key, () => {
      const { error: failure } = eventsPoll.get(key)
      if (failure === null || !isKeyRefused(failure)) return
      forget()
      setMessage(errorMessage(failure))
    })
  }, [ready, key, forget])

  // Le message d'une lecture ratée tant qu'elle n'a pas réussi depuis ; effacé à la suivante qui réussit.
  const shown = ready && error !== null ? errorMessage(error) : message

  return { status, message: shown, cameras, events, key, connect, forget }
}
