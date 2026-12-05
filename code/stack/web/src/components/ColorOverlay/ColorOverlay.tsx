import { useEffect, useState } from 'react'
import { fetchSnapshot } from '@/lib/api'
import { OVERLAY_CLASS } from './constants'
import { referenceInstant } from './helpers'
import type { ColorOverlayProps } from './types'

/**
 * Colorise le direct de nuit (essai) : une image de jour de la même caméra (fixe) posée par-dessus en mode de fusion « couleur » donne ses teintes à la
 * luminosité de l'image infrarouge. Le décor fixe prend des couleurs plausibles ; ce qui bouge n'a pas de vraie couleur.
 */
const ColorOverlay = ({ apiKey, camera }: ColorOverlayProps) => {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let cancelled = false
    let url = ''
    fetchSnapshot(apiKey, camera, referenceInstant(new Date()))
      .then(({ blob }) => {
        if (cancelled) return
        url = URL.createObjectURL(blob)
        setSrc(url)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [apiKey, camera])
  return src ? <img className={OVERLAY_CLASS} src={src} alt="" aria-hidden="true" /> : null
}

export default ColorOverlay
