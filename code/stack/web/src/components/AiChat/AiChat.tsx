import { useEffect, useRef, useState } from 'react'
import { ApiError, askAi, cancelAi, fetchAi, rateRecapPoint } from '@/lib/api'
import { usePageVisible } from '@/lib/usePageVisible'
import type { AiState, RecapRating } from '@/types'
import { itemsOf } from './helpers'
import AiChatUI from './UI'
import { BUSY_ERROR, FAST_POLL_MS, KEYBOARD_MS, MAX_ROWS, NOT_CONFIGURED_ERROR, PAGE_SIZE, RATE_ERROR, READ_ERROR, SEND_ERROR, SLOW_POLL_MS } from './constants'
import type { AiChatProps } from './types'

/** Le brouillon de la question, gardé sur l'appareil (un onglet changé ou une page rechargée ne le perd pas). */
const DRAFT_KEY = 'house-ai-draft'
const readDraft = (): string => {
  try {
    return localStorage.getItem(DRAFT_KEY) ?? ''
  } catch {
    return ''
  }
}
const saveDraft = (text: string) => {
  try {
    if (text) localStorage.setItem(DRAFT_KEY, text)
    else localStorage.removeItem(DRAFT_KEY)
  } catch {
    // Stockage refusé : le brouillon reste seulement en mémoire.
  }
}

const errorOf = (failure: unknown, fallback: string): string =>
  failure instanceof ApiError && failure.status === 409 ? BUSY_ERROR : failure instanceof ApiError && failure.status === 503 ? NOT_CONFIGURED_ERROR : fallback

/** Une conversation avec le Claude du mini PC (lecture seule), gardée par l'API ; relue souvent pendant qu'il travaille. Le chat avec Claude, dans sa fenêtre (`App` : en bas à droite sur grand écran, tout l'écran sur téléphone). */
const AiChat = ({ apiKey, onTab, onOpenCamera, focusInput = 0, onClose }: AiChatProps) => {
  const [state, setState] = useState<AiState | null>(null)
  const [draft, setDraft] = useState(readDraft)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(() => Date.now())
  const visible = usePageVisible()
  const listRef = useRef<HTMLDivElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  // Les derniers messages et récaps seulement ; « Messages plus anciens » en montre d'autres.
  const [shown, setShown] = useState(PAGE_SIZE)
  // Les récaps dont « Voir plus » (les points pas intéressants) est ouvert.
  const [openRecaps, setOpenRecaps] = useState<ReadonlySet<string>>(new Set())
  const open = state?.progress != null

  // La conversation relue : vite pendant qu'une question est en cours, lentement sinon ; rien quand la page est cachée.
  useEffect(() => {
    if (!visible) return
    let cancelled = false
    const read = () =>
      fetchAi(apiKey).then(
        (next) => {
          if (cancelled) return
          setState(next)
          setError((current) => (current === READ_ERROR ? '' : current))
        },
        (failure: unknown) => {
          if (!cancelled) setError(errorOf(failure, READ_ERROR))
        },
      )
    read()
    const timer = window.setInterval(read, open ? FAST_POLL_MS : SLOW_POLL_MS)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [apiKey, visible, open])

  // Le compteur « Claude travaille · 42 s ».
  useEffect(() => {
    if (!open) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [open])

  // En bas à l'ouverture et quand le champ prend la main (`onFocus`, et le bouton de Claude d'une caméra) : jamais tout seul (message, récap, sondage).
  // C'est la zone des messages qui défile (la fenêtre garde le champ en bas) ; fenêtre fermée avant la fin du clavier : plus rien à faire défiler.
  const toBottom = () => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }
  const loaded = state !== null
  // À l'ouverture de la fenêtre, une fois la conversation lue : les derniers messages.
  useEffect(() => {
    if (loaded) toBottom()
  }, [loaded])

  // Depuis le bouton de Claude d'une caméra : une fois la conversation lue, en bas et le champ prêt (le clavier s'ouvre sur téléphone, `onFocus` redescend).
  const focused = useRef(0)
  useEffect(() => {
    if (!loaded || focusInput === 0 || focused.current === focusInput) return
    focused.current = focusInput
    toBottom()
    inputRef.current?.focus()
  }, [loaded, focusInput])

  const run = (call: Promise<AiState>, fallback: string, onDone?: () => void) => {
    setBusy(true)
    setError('')
    call.then(
      (next) => {
        setState(next)
        onDone?.()
      },
      (failure: unknown) => setError(errorOf(failure, fallback)),
    ).finally(() => setBusy(false))
  }

  // Une note de récap s'affiche tout de suite ; un refus de l'API la remet comme avant.
  const setRating = (recapId: string, pointId: string, rating: RecapRating | null) =>
    setState(
      (current) =>
        current && {
          ...current,
          recaps: current.recaps.map((recap) =>
            recap.id !== recapId ? recap : { ...recap, points: recap.points.map((point) => (point.id === pointId ? { ...point, rating } : point)) },
          ),
        },
    )
  const rate = (recapId: string, pointId: string, rating: RecapRating) => {
    const before = state?.recaps.find((recap) => recap.id === recapId)?.points.find((point) => point.id === pointId)?.rating ?? null
    const next = before === rating ? null : rating
    setRating(recapId, pointId, next)
    setError('')
    rateRecapPoint(apiKey, recapId, pointId, next).catch(() => {
      setRating(recapId, pointId, before)
      setError(RATE_ERROR)
    })
  }

  const startedAt = state?.progress?.startedAt ?? null
  return (
    <AiChatUI
      state={state}
      items={itemsOf(state).slice(-shown)}
      hidden={Math.max(0, itemsOf(state).length - shown)}
      onMore={() => setShown((count) => count + PAGE_SIZE)}
      onRate={rate}
      openRecaps={openRecaps}
      onToggleRecap={(id) =>
        setOpenRecaps((current) => {
          const next = new Set(current)
          if (next.has(id)) next.delete(id)
          else next.add(id)
          return next
        })
      }
      draft={draft}
      rows={Math.min(MAX_ROWS, Math.max(1, draft.split('\n').length))}
      // Le clavier met un moment à s'ouvrir (et le navigateur fait son propre défilement) : en bas tout de suite, puis encore pendant l'ouverture.
      onFocus={() => [0, ...KEYBOARD_MS].forEach((delay) => window.setTimeout(toBottom, delay))}
      onDraft={(text) => {
        setDraft(text)
        saveDraft(text)
      }}
      onSend={() => {
        const text = draft.trim()
        if (!text || busy || open) return
        run(askAi(apiKey, text), SEND_ERROR, () => {
          setDraft('')
          saveDraft('')
        })
      }}
      onCancel={() => run(cancelAi(apiKey), SEND_ERROR)}
      onLink={(target) => {
        if (target.kind === 'tab') onTab?.(target.tab)
        else if (target.kind === 'clip') onOpenCamera?.(target.camera, target.id, target.at)
        else onOpenCamera?.(target.camera, undefined, target.at)
      }}
      busy={busy}
      error={error}
      elapsed={startedAt === null ? null : Math.max(0, now / 1000 - startedAt)}
      now={now}
      listRef={listRef}
      onClose={onClose}
      inputRef={inputRef}
    />
  )
}

export default AiChat
