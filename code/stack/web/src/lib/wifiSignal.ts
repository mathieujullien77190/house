// Le signal WiFi d'un appareil (dBm) en trois niveaux, comme les barres d'un téléphone : partagé par l'onglet Box (`SignalBars`) et la vue Matrix de la 3D (`House3D/matrix.ts`).

/** Bon (3 barres vertes), moyen (2 barres orange), faible (1 barre rouge) ; inconnu : barres grises. */
export type SignalLevel = 'good' | 'medium' | 'weak' | 'unknown'

/** Bon à partir de −60 dBm, moyen jusqu'à −72 dBm, faible en dessous. */
export const SIGNAL_GOOD_DBM = -60
export const SIGNAL_MEDIUM_DBM = -72

/** Le nombre de barres allumées de chaque niveau. */
export const SIGNAL_BARS: Record<SignalLevel, number> = { good: 3, medium: 2, weak: 1, unknown: 0 }

/** Les couleurs des barres allumées (celles des cercles de la vue Matrix) ; inconnu : gris. */
export const SIGNAL_COLORS: Record<SignalLevel, string> = { good: '#2fd45a', medium: '#ff9a1f', weak: '#ff3b30', unknown: '#8e939a' }

/** Le niveau d'un signal ; null, absent ou positif (la prise Kasa rend 0 sans mesure) : inconnu. */
export const signalLevel = (dbm: number | null | undefined): SignalLevel => {
  if (typeof dbm !== 'number' || !Number.isFinite(dbm) || dbm >= 0) return 'unknown'
  if (dbm >= SIGNAL_GOOD_DBM) return 'good'
  return dbm >= SIGNAL_MEDIUM_DBM ? 'medium' : 'weak'
}
