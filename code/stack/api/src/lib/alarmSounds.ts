// Les cinq sons des alarmes de l'enceinte, fabriqués ici (WAV 16 bits mono) : aucun fichier à héberger, l'enceinte les lit depuis le serveur de la vidéo (`castMedia.ts`, `/alarm/<n>.wav`).
// Chaque son est calculé à la première demande puis gardé (une demi-seconde de calcul au plus, environ 700 Ko).
export const SAMPLE_RATE = 44_100
/** Le niveau du son (0 à 1) : le volume réel est celui de l'enceinte. */
const LEVEL = 0.8

export interface AlarmSound {
  id: number
  name: string
}

/** Un son : sa fréquence (Hz) et son amplitude (0 à 1) à l'instant `t` (secondes), ou null s'il est fini. */
type Voice = (t: number) => { hz: number; gain: number } | null

const TAU = Math.PI * 2

/** Une note qui s'éteint : montée courte puis descente douce sur `length` secondes. */
const decay = (t: number, length: number): number => Math.min(1, t / 0.01) * Math.max(0, 1 - t / length) ** 1.5

/** Une série de notes, une toutes les `every` secondes, chacune de `length` secondes. */
const notes =
  (hzs: number[], every: number, length: number): Voice =>
  (t) => {
    const index = Math.floor(t / every)
    if (index >= hzs.length) return null
    const at = t - index * every
    // Une fréquence nulle est un silence.
    return at < length && hzs[index] > 0 ? { hz: hzs[index], gain: decay(at, length) } : { hz: hzs[index], gain: 0 }
  }

const VOICES: Record<number, { name: string; voice: Voice }> = {
  // Quatre bips aigus bien séparés.
  1: { name: 'Bip', voice: (t) => (t < 4 ? { hz: 880, gain: t % 1 < 0.35 ? Math.min(1, (t % 1) / 0.01, (0.35 - (t % 1)) / 0.01) : 0 } : null) },
  // Do, mi, sol, do aigu, deux fois : un carillon.
  2: { name: 'Carillon', voice: notes([523.25, 659.25, 783.99, 1046.5, 523.25, 659.25, 783.99, 1046.5], 0.9, 0.85) },
  // Une sirène qui monte et descend, trois fois.
  3: {
    name: 'Sirène',
    voice: (t) => (t < 6 ? { hz: 700 + 500 * (0.5 - 0.5 * Math.cos((TAU * t) / 2)), gain: Math.min(1, t / 0.05, (6 - t) / 0.05) } : null),
  },
  // « Coucou » : deux notes descendantes, trois fois.
  4: { name: 'Coucou', voice: notes([783.99, 622.25, 0, 783.99, 622.25, 0, 783.99, 622.25], 0.6, 0.5) },
  // « Intrusion » : le trille d'une alarme de cambriolage, mesuré sur deux enregistrements (12 décembre 2026, même résultat) : une fréquence qui monte et redescend en triangle entre 2 400 et 3 450 Hz, environ cinq fois par seconde (0,195 s par aller-retour), six secondes.
  5: {
    name: 'Intrusion',
    voice: (t) => (t < 6 ? { hz: 2400 + 1050 * (1 - Math.abs(2 * ((t / 0.195) % 1) - 1)), gain: Math.min(1, t / 0.02, (6 - t) / 0.02) } : null),
  },
}

export const ALARM_SOUNDS: AlarmSound[] = Object.entries(VOICES).map(([id, { name }]) => ({ id: Number(id), name }))
export const isSoundId = (value: unknown): value is number => typeof value === 'number' && Object.hasOwn(VOICES, value)

const header = (bytes: number): Buffer => {
  const head = Buffer.alloc(44)
  head.write('RIFF', 0)
  head.writeUInt32LE(36 + bytes, 4)
  head.write('WAVEfmt ', 8)
  head.writeUInt32LE(16, 16)
  head.writeUInt16LE(1, 20) // PCM
  head.writeUInt16LE(1, 22) // mono
  head.writeUInt32LE(SAMPLE_RATE, 24)
  head.writeUInt32LE(SAMPLE_RATE * 2, 28)
  head.writeUInt16LE(2, 32)
  head.writeUInt16LE(16, 34)
  head.write('data', 36)
  head.writeUInt32LE(bytes, 40)
  return head
}

const made = new Map<number, Buffer>()

/** Le fichier WAV du son `id`, ou null s'il n'existe pas. */
export const soundOf = (id: number): Buffer | null => {
  const cached = made.get(id)
  if (cached) return cached
  const entry = VOICES[id]
  if (!entry) return null
  const samples: number[] = []
  let phase = 0
  for (let at = 0; ; at += 1) {
    const t = at / SAMPLE_RATE
    const tone = entry.voice(t)
    if (!tone) break
    phase += (TAU * tone.hz) / SAMPLE_RATE
    samples.push(Math.round(Math.sin(phase) * tone.gain * LEVEL * 32767))
  }
  const data = Buffer.alloc(samples.length * 2)
  samples.forEach((sample, index) => data.writeInt16LE(sample, index * 2))
  const wav = Buffer.concat([header(data.length), data])
  made.set(id, wav)
  return wav
}
