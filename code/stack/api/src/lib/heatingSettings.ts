// Les réglages de la règle du chauffage automatique, gardés dans STATE_DIR/heating.json (écriture dans un fichier temporaire puis renommé).
import type { DocStore } from './docStore.ts'

export interface HeatingSettings {
  /** La règle est active. */
  enabled: boolean
  /** Chauffer quand il fait moins que ça (°C). */
  thresholdC: number
  /** La durée de chaque activation (minutes) : la prise s'éteint ensuite toute seule. */
  minutes: number
  /** Le temps entre le DÉBUT d'une activation et la suivante possible (minutes) : la durée allumée, plus le repos. */
  cooldownMinutes: number
  /** La protection : un mouvement vu par le détecteur intérieur éteint le chauffage (allumé par la règle ou à la main). */
  motionGuard: boolean
  /**
   * Le mode bêta « maintien » : la règle tient la température au seuil par des chauffes courtes et rapprochées (durée selon l'écart au seuil, `betaMinutes`),
   * sans suivre `minutes` ni `cooldownMinutes`. Moins de dents de scie, donc moins de chaleur perdue au-dessus du seuil.
   */
  beta: boolean
}

/** Mode bêta : le temps entre le début d'une chauffe et la suivante possible (secondes) ; le détecteur Hue ne redonne sa température que toutes les quelques minutes. */
export const BETA_GAP_SECONDS = 6 * 60
/** Mode bêta : la chauffe la plus longue (minutes) ; avec `BETA_GAP_SECONDS`, le chauffage tourne au plus 5 minutes sur 6. */
export const BETA_MAX_MINUTES = 5
/** Mode bêta : la durée d'une chauffe d'après l'écart au seuil (°C) : 1 minute par demi-degré manquant, de 1 à `BETA_MAX_MINUTES` (le minuteur de la prise compte en minutes entières). */
export const betaMinutes = (thresholdC: number, celsius: number): number => Math.min(BETA_MAX_MINUTES, Math.max(1, Math.ceil((thresholdC - celsius) * 2)))

/** Le prix du kWh en heures creuses (€ TTC) : 0,1589 € chez TotalEnergies au 8 novembre 2026 (donné par l'utilisateur). Une constante, pas un réglage. */
export const OFF_PEAK_PRICE_KWH = 0.1589
/** Le prix du kWh en heures pleines (€ TTC) : 0,2142 €. Copié dans `sync/src/cameraEnergy.ts` : si l'un change, changer l'autre. */
export const PEAK_PRICE_KWH = 0.2142

/** Les heures creuses « HH:MM » heure de Paris : 23:10 → 07:10 chez Enedis, été comme hiver (donné par l'utilisateur). Des constantes, pas des réglages. Copiées dans `sync/src/cameraEnergy.ts` : si l'un change, changer l'autre. */
export const OFF_PEAK_START = '23:10'
export const OFF_PEAK_END = '07:10'

/** La puissance du chauffage en watts (donnée par l'utilisateur ; la prise HS100 ne mesure rien), pour chiffrer le coût. Une constante, pas un réglage. */
export const HEATER_WATTS = 2000

export const DEFAULT_SETTINGS: HeatingSettings = {
  enabled: true,
  thresholdC: 3,
  minutes: 5,
  cooldownMinutes: 20,
  motionGuard: false,
  beta: false,
}

const MIN_THRESHOLD = -30
const MAX_THRESHOLD = 30
/** Le même plafond que le minuteur de la prise. */
const MAX_MINUTES = 120
const MAX_COOLDOWN = 1440

/**
 * Les réglages demandés par une requête, fusionnés avec les actuels : une valeur absente garde l'ancienne.
 * Rend le texte de l'erreur si une valeur est refusée.
 */
export const mergeSettings = (body: unknown, current: HeatingSettings): HeatingSettings | string => {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) return 'body must be an object'
  const { enabled, thresholdC, minutes, cooldownMinutes, motionGuard, beta } = body as Record<string, unknown>
  const next = { ...current }
  if (enabled !== undefined) {
    if (typeof enabled !== 'boolean') return 'enabled must be a boolean'
    next.enabled = enabled
  }
  if (beta !== undefined) {
    if (typeof beta !== 'boolean') return 'beta must be a boolean'
    next.beta = beta
  }
  if (motionGuard !== undefined) {
    if (typeof motionGuard !== 'boolean') return 'motionGuard must be a boolean'
    next.motionGuard = motionGuard
  }
  if (thresholdC !== undefined) {
    if (typeof thresholdC !== 'number' || !Number.isFinite(thresholdC) || thresholdC < MIN_THRESHOLD || thresholdC > MAX_THRESHOLD) {
      return `thresholdC must be a number from ${MIN_THRESHOLD} to ${MAX_THRESHOLD}`
    }
    next.thresholdC = thresholdC
  }
  if (minutes !== undefined) {
    if (typeof minutes !== 'number' || !Number.isInteger(minutes) || minutes < 1 || minutes > MAX_MINUTES) return `minutes must be an integer from 1 to ${MAX_MINUTES}`
    next.minutes = minutes
  }
  if (cooldownMinutes !== undefined) {
    if (typeof cooldownMinutes !== 'number' || !Number.isInteger(cooldownMinutes) || cooldownMinutes > MAX_COOLDOWN) {
      return `cooldownMinutes must be an integer up to ${MAX_COOLDOWN}`
    }
    next.cooldownMinutes = cooldownMinutes
  }
  if (next.cooldownMinutes < next.minutes) return 'cooldownMinutes must be at least minutes (the delay counts from the start of an activation)'
  return next
}

export const createHeatingSettings = (file: DocStore) => {
  const store = {
    /** Les réglages gardés ; ceux par défaut si le fichier manque ou est abîmé. */
    get: (): HeatingSettings => {
      try {
        const merged = mergeSettings(JSON.parse(file.read()), DEFAULT_SETTINGS)
        return typeof merged === 'string' ? DEFAULT_SETTINGS : merged
      } catch {
        return DEFAULT_SETTINGS
      }
    },
    set: (settings: HeatingSettings): void => {
      file.write(JSON.stringify(settings, null, 2))
    },
    /** Désactive la règle (un mouvement a coupé le chauffage) ; les autres réglages restent. */
    disable: (): void => store.set({ ...store.get(), enabled: false }),
  }
  return store
}

export type HeatingSettingsStore = ReturnType<typeof createHeatingSettings>
