export const ENABLED_LABEL = 'Activer la règle'
/** Le mode du chauffage automatique : coupé, la règle réglée (durée et délai), ou le mode bêta (maintien de la température par chauffes courtes). */
export type HeatingMode = 'off' | 'rule' | 'beta'
export const MODES_LABEL = 'Chauffage automatique'
export const MODES: { id: HeatingMode; label: string }[] = [
  { id: 'off', label: 'Rien' },
  { id: 'rule', label: 'Règle' },
  { id: 'beta', label: 'Bêta' },
]
export const MODE_HINTS: Record<HeatingMode, string> = {
  off: 'Aucun chauffage automatique.',
  rule: 'Sous la température, chauffe pendant la durée réglée, puis attend le délai.',
  beta: 'Garde la température : chauffes courtes de 1 à 5 min selon l’écart, toutes les 6 min au plus.',
}
export const SAVE_LABEL = 'Enregistrer'
export const INVALID_TEXT = 'Vérifiez les valeurs : des nombres entiers pour les durées, un nombre pour la température.'
export const SAVE_ERROR_TEXT = 'Les réglages n’ont pas été enregistrés.'

export const FIELD_LABELS = {
  threshold: 'Température (°C)',
  minutes: 'Durée (min)',
  cooldown: 'Délai avant réactivation (min)',
}
export const COOLDOWN_HINT = 'compté depuis le début d’une activation'
