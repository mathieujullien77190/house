const UNITS = ['o', 'Ko', 'Mo', 'Go']

export const formatSize = (bytes: number): string => {
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${unit === 0 ? value : value.toFixed(1)} ${UNITS[unit]}`
}

export const formatDateMs = (ms: number): string => new Date(ms).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'medium' })

/** Un horodatage de l'enregistreur (secondes) en deux textes : le jour, puis l'heure. */
export const splitSeconds = (seconds: number): { date: string; time: string } => splitMs(seconds * 1000)

/** Un instant (millisecondes) en deux textes : le jour, puis l'heure. */
export const splitMs = (ms: number): { date: string; time: string } => {
  const date = new Date(ms)
  return { date: date.toLocaleDateString('fr-FR', { dateStyle: 'short' }), time: date.toLocaleTimeString('fr-FR', { timeStyle: 'medium' }) }
}

/** Une durée en secondes, lisible : « 3 j 04 h 12 », « 12 h 05 », « 8 min » ; des secondes seulement sous une minute. */
export const formatDuration = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds))
  if (total < 60) return `${total} s`
  const minutes = Math.floor(total / 60) % 60
  const hours = Math.floor(total / 3600) % 24
  const days = Math.floor(total / 86400)
  const pad = (value: number): string => String(value).padStart(2, '0')
  if (days > 0) return `${days} j ${pad(hours)} h ${pad(minutes)}`
  if (hours > 0) return `${hours} h ${pad(minutes)}`
  return `${minutes} min`
}
