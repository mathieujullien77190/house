import type { LiveSources } from '@/lib/live'
import { orientationOf } from './data'
import { shotOf, shotsVersion, subscribeShots } from './sceneShots'

/** Un silence d'une milliseconde (WAV, 8 bits, 8 kHz) : le son du direct de la démo. */
const SILENCE = 'data:audio/wav;base64,UklGRiwAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQgAAACAgICAgICAgA=='

const escapeXml = (text: string): string => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Un nombre de 0 à 1, toujours le même pour la même graine (un petit générateur : de quoi placer des formes sans rien tirer au hasard). */
const unit = (seed: number, rank: number): number => {
  const value = Math.sin(seed * 12.9898 + rank * 78.233) * 43758.5453
  return value - Math.floor(value)
}

/** La teinte d'une caméra, tirée de son nom : chacune a ses couleurs. */
const hueOf = (camera: string): number => [...camera].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 360, 7)

/** L'heure d'une image, écrite sur elle (« 14:05:09 »). */
export const clockOf = (seconds: number): string => new Date(seconds * 1000).toLocaleTimeString('fr-FR')

interface FrameOptions {
  /** Ce qui est écrit en haut à droite : « EN DIRECT » ou l'heure de l'image. */
  label: string
  /** Place les formes : la même graine, la même image. */
  seed: number
  /** Vrai : les formes bougent d'elles-mêmes (animation SVG, jouée aussi dans une balise <img>) ; faux : une image fixe. */
  animated: boolean
}

/**
 * Une image fictive de caméra, en SVG : un dégradé sombre à la teinte de la caméra, un sol, un faux arbre, une silhouette qui se déplace, le nom de la caméra et la mention « image fictive ».
 * Une caméra tournée dans ses réglages (`upright`) donne un cadre en portrait, les autres un cadre 16/9. Aucune vraie image n'entre dans la démo.
 */
export const cameraSvg = (camera: string, { label, seed, animated }: FrameOptions): string => {
  const [width, height] = orientationOf(camera) === 'upright' ? [360, 640] : [640, 360]
  const hue = hueOf(camera)
  const name = escapeXml(camera)
  const horizon = Math.round(height * 0.62)
  const size = Math.round(Math.min(width, height) * 0.14)
  const [from, to] = [Math.round(width * (0.1 + unit(seed, 1) * 0.3)), Math.round(width * (0.6 + unit(seed, 2) * 0.3))]
  const person = animated
    ? `<g><circle cx="0" cy="${horizon - size * 2}" r="${size / 2}" fill="#d9dde3"/><rect x="${-size / 2}" y="${horizon - size * 1.5}" width="${size}" height="${size * 2}" rx="${size / 3}" fill="#c3c9d2"/><animateTransform attributeName="transform" type="translate" values="${from} 0;${to} 0;${from} 0" dur="9s" repeatCount="indefinite"/></g>`
    : `<g transform="translate(${from} 0)"><circle cx="0" cy="${horizon - size * 2}" r="${size / 2}" fill="#d9dde3"/><rect x="${-size / 2}" y="${horizon - size * 1.5}" width="${size}" height="${size * 2}" rx="${size / 3}" fill="#c3c9d2"/></g>`
  const blink = animated ? '<animate attributeName="opacity" values="1;0.15;1" dur="1.6s" repeatCount="indefinite"/>' : ''
  const tree = `<circle cx="${Math.round(width * (0.15 + unit(seed + 7, 3) * 0.1))}" cy="${horizon - size * 2}" r="${size * 1.6}" fill="hsl(${hue} 35% 22%)"/><rect x="${Math.round(width * 0.15) - 4}" y="${horizon - size * 2}" width="8" height="${size * 2}" fill="hsl(${hue} 25% 14%)"/>`
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="hsl(${hue} 30% 20%)"/><stop offset="1" stop-color="hsl(${hue} 25% 9%)"/></linearGradient></defs>`,
    `<rect width="${width}" height="${height}" fill="url(#sky)"/>`,
    `<rect y="${horizon}" width="${width}" height="${height - horizon}" fill="hsl(${hue} 20% 12%)"/>`,
    tree,
    person,
    `<text x="14" y="26" font-family="sans-serif" font-size="${Math.round(size * 0.9)}" fill="#fff" fill-opacity="0.9">${name}</text>`,
    `<g font-family="sans-serif" font-size="${Math.round(size * 0.7)}" fill="#fff"><circle cx="${width - 120}" cy="20" r="6" fill="#ff3b30">${blink}</circle><text x="${width - 108}" y="26" fill-opacity="0.9">${escapeXml(label)}</text></g>`,
    `<text x="14" y="${height - 14}" font-family="sans-serif" font-size="${Math.round(size * 0.7)}" fill="#fff" fill-opacity="0.55">Démo : image fictive</text>`,
    '</svg>',
  ].join('')
}

/** Une image SVG en adresse `data:` : une balise <img> la charge sans aucune requête. */
export const svgUrl = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** L'image gardée d'une caméra à un instant (secondes depuis 1970), pour la frise : l'heure y est écrite. */
export const snapshotSvg = (camera: string, at: number): string => cameraSvg(camera, { label: clockOf(at), seed: at, animated: false })

/** Les adresses des médias de la démo : le direct est ce que voit la caméra dans la vue 3D (`sceneShots.ts`, une vue toutes les 20 s), l'image fictive tant que la vue 3D ne l'a pas prise ; le son, un silence. */
export const demoSources: LiveSources = {
  live: (camera) => shotOf(camera) ?? svgUrl(cameraSvg(camera, { label: 'EN DIRECT', seed: 0, animated: true })),
  audio: () => SILENCE,
  subscribe: subscribeShots,
  version: shotsVersion,
}
