// Le thème de la WebApp : clair par défaut (sombre dans la démo), le bouton de la barre bascule en sombre (et inversement). Le choix est gardé sur l'appareil ; le réglage du système n'est pas suivi.
import { useCallback, useEffect, useState } from 'react'
import { isDemo } from '@/demo/env'

const STORAGE_KEY = 'house-theme'

export type Theme = 'light' | 'dark'

/** Sans choix gardé : clair, sauf la démo (GitHub Pages), sombre. */
const fallback = (): Theme => (isDemo() ? 'dark' : 'light')

const readTheme = (): Theme => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    return saved === 'dark' || saved === 'light' ? saved : fallback()
  } catch {
    return fallback()
  }
}

export const useTheme = (): { theme: Theme; toggle: () => void } => {
  const [theme, setTheme] = useState<Theme>(readTheme)
  // L'attribut posé sur la page fait basculer les jetons de couleur (`@house/ui/tokens.css`) et le variant `dark:`.
  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])
  const toggle = useCallback(() => {
    setTheme((current) => {
      const next: Theme = current === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(STORAGE_KEY, next)
      } catch {
        // pas de stockage : le choix ne survit pas au rechargement
      }
      return next
    })
  }, [])
  return { theme, toggle }
}
