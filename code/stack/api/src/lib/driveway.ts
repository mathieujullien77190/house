// L'allée du portail vue par la caméra « portail » : sert à savoir si la voiture de l'utilisateur est garée (`services/carAbsenceService.ts`).
// Pas d'IA ni de quota : on compare la zone pavée de l'image (le bas de l'image, jamais la rue) à une image de référence de l'allée vide. Une voiture qui couvre le pavé fait chuter la corrélation
// (mesures du 12 décembre 2026 sur les clips de la caméra : 0,03 à 0,2 voiture garée, 0,5 à 1,0 allée vide, de jour comme de nuit en infrarouge).
// ffmpeg (déjà dans l'image) découpe la zone et la réduit à 44 x 22 pixels gris ; la corrélation est celle de Pearson (insensible à la luminosité d'ensemble).
import { spawn } from 'node:child_process'

export const REGION_WIDTH = 44
export const REGION_HEIGHT = 22
export const REGION_SIZE = REGION_WIDTH * REGION_HEIGHT
/** La zone : fractions de l'image (pavé de l'allée, sous le portail et sa rue). */
const FILTER = `crop=iw*0.69:ih*0.61:iw*0.06:ih*0.39,scale=${REGION_WIDTH}:${REGION_HEIGHT},format=gray`
/** Un écart-type de gris sous ce seuil : image noire ou vide (caméra coupée), jamais une mesure. */
const MIN_SPREAD = 4

/** L'allée vide, de jour (11 décembre 2026 : image d'un clip de la caméra, zone réduite), pour démarrer sans rien apprendre. */
export const EMPTY_DRIVEWAY_SEED = 'r3UxfXZ+goiTmJufpKqonqSSk4yJg3qDgZqMhp6ci5iDjG5qb2ZbV0RRaGGibTKQl6OipKGXioGJiHx+iYd8f42GcWhYS4h4iop2dIqDjYduc4BnW2FSWF1PQJyim46RhHBxZWRtb2lvd4CHkZGJYThQa2Z4i32Rdl6FkpyUhGpmUEZDYj52h3lxb2p3cWxhYGRocnyGkYyHhpOPf29uX2yxio1oV3qOgo+FcF5QWVlbYWViXWRpaG9wbWNpZmlvb3R/iH51goRsYVBXg5Z/foN+YV5eXmhpWVZRSV1fZFheYGlnZmlhY2VnaGtqZXV7f4N6f11JRz5adm+snZh6VU1RZF5LVWFgT2heU1leZGhoZWRdXmRoZGxvWVpreXZ3Zk9KTUhpi66ng19pZktXW0pWdX5aV1ZiX1tdYGBjYl1WWF5aZVpaUl1wa2VWW2BUT0h3wJqLZXaEW1JRUF9egVZZXVxgX19iXmhjVVNbX2VnYG1gYW92dnJgTk1POEWqtn5+al5hWUpXV3JYTlRYY2BdW2ViZm1fYl9pa2hrbmtnam5ycnFmWlA7L2uvcl5vinNtVWhhX3dBWGFkWVNVXl9mXl1bYnZuZ3d1anNpd3Z2e3VkUUdLP2txamGDj29vooR/ZURWZ19cUVpcXmZaXmJnkIRqeXRmcXFmcmxsY19gcVs1M1thhXOAdXSzdlqHPVllYF5XWFxhbmxvbmiDhG1zcm1naWBbVWZrWmBvZERAVF1ffm9amKF4U3BGUk9TYWFSVlpnbF1iZGF0fXVyc3FoZGlgXmJhZ25iW0pDRFRtZ2y3loCGnT82QE5XWUtWWFtiXVpVYWx0aGhqcWllcGlfWGFaY19XVDw1VZFhmrWLjKenSVNXU1hYU09ZXVxoX1RZZGZpXGBnYmFueW5jYGNaUFBgPzk5boG/pIGStK9IQk5PWFtTVFhhV2JXVlBUX2hkaW1nZGZobW5iX2FSTmRgNzA6jbyTfpyyrUVDUlBZVFRNVVJUXlZbX1xdZ2NkbGtsamJcaGRfYFphW1FNUUFpond3oauwSU1JO1FXVUVNU1ZXblFRTFVnYVxjZ15sbF5jX1dZWF5WWWdZOTtzaH2hqrJHSjo4TlVPVl1YWVpVUk5DUmNjYGVkW2p1Z15ea2NaY0tBVVtrZU1EeaasolFON0hOYV5LWVRgV0lQZlJdZW5tY21eX2dpZGFmWVNgSU5OT2Jqbz50nKuBQFRGQVBYUVNSS0xTX2JaVlhgXGZvaWJeW1liX2FhU1hfX1ZaWGKCbD13nXE='

/** Les pixels de la zone de l'allée dans une image JPEG ; null si ffmpeg échoue ou si l'image est vide. */
export const drivewayRegion = (jpeg: Buffer, run: typeof spawn = spawn): Promise<Uint8Array | null> =>
  new Promise((resolve) => {
    const chunks: Buffer[] = []
    const ffmpeg = run('ffmpeg', ['-v', 'error', '-i', 'pipe:0', '-vf', FILTER, '-f', 'rawvideo', 'pipe:1'], { stdio: ['pipe', 'pipe', 'ignore'] })
    ffmpeg.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk))
    ffmpeg.on('error', () => resolve(null))
    ffmpeg.on('close', () => {
      const pixels = new Uint8Array(Buffer.concat(chunks))
      resolve(pixels.length === REGION_SIZE && spread(pixels) >= MIN_SPREAD ? pixels : null)
    })
    ffmpeg.stdin?.on('error', () => undefined)
    ffmpeg.stdin?.end(jpeg)
  })

const mean = (values: ArrayLike<number>): number => {
  let sum = 0
  for (let i = 0; i < values.length; i += 1) sum += values[i]
  return sum / values.length
}

/** L'écart-type des gris. */
export const spread = (values: ArrayLike<number>): number => {
  const m = mean(values)
  let sum = 0
  for (let i = 0; i < values.length; i += 1) sum += (values[i] - m) ** 2
  return Math.sqrt(sum / values.length)
}

/** La corrélation de Pearson entre deux zones (de -1 à 1) ; 0 si l'une est unie. */
export const correlation = (a: ArrayLike<number>, b: ArrayLike<number>): number => {
  const ma = mean(a)
  const mb = mean(b)
  let cross = 0
  let va = 0
  let vb = 0
  for (let i = 0; i < a.length; i += 1) {
    cross += (a[i] - ma) * (b[i] - mb)
    va += (a[i] - ma) ** 2
    vb += (b[i] - mb) ** 2
  }
  return va === 0 || vb === 0 ? 0 : cross / Math.sqrt(va * vb)
}
