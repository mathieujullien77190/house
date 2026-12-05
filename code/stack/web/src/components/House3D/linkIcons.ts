import * as THREE from 'three'

/** Le type de liaison d'un trait : WiFi, Zigbee, RJ45 (câble réseau), roue crantée (une carte ESP32 qui commande des volets : par radio ou par servos, jamais du WiFi), HDMI. */
export type LinkKind = 'wifi' | 'zigbee' | 'rj45' | 'servo' | 'hdmi'

const SIZE = 128
const textures = new Map<LinkKind, THREE.CanvasTexture>()

/** Dessine l'icône d'une liaison : un disque sombre et le symbole en blanc. */
const draw = (ctx: CanvasRenderingContext2D, kind: LinkKind): void => {
  ctx.clearRect(0, 0, SIZE, SIZE)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.8)'
  ctx.beginPath()
  ctx.arc(64, 64, 60, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#ffffff'
  ctx.fillStyle = '#ffffff'
  ctx.lineWidth = 9
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  const arc = (x: number, y: number, radius: number, from: number, to: number): void => {
    ctx.beginPath()
    ctx.arc(x, y, radius, from, to)
    ctx.stroke()
  }
  const poly = (points: [number, number][]): void => {
    ctx.beginPath()
    points.forEach(([x, y], index) => (index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)))
    ctx.stroke()
  }
  if (kind === 'wifi') {
    for (const radius of [20, 38, 56]) arc(64, 92, radius, -Math.PI * 0.75, -Math.PI * 0.25)
    ctx.beginPath()
    ctx.arc(64, 92, 7, 0, Math.PI * 2)
    ctx.fill()
  } else if (kind === 'zigbee') {
    poly([[38, 40], [90, 40], [38, 88], [90, 88]])
  } else if (kind === 'rj45') {
    poly([[36, 80], [36, 46], [54, 46], [54, 38], [74, 38], [74, 46], [92, 46], [92, 80], [36, 80]])
    for (const x of [48, 60, 72, 84]) poly([[x, 80], [x, 66]])
  } else if (kind === 'servo') {
    arc(64, 64, 22, 0, Math.PI * 2)
    for (let tooth = 0; tooth < 8; tooth += 1) {
      const angle = (tooth / 8) * Math.PI * 2
      poly([[64 + Math.cos(angle) * 28, 64 + Math.sin(angle) * 28], [64 + Math.cos(angle) * 44, 64 + Math.sin(angle) * 44]])
    }
  } else {
    poly([[34, 48], [94, 48], [94, 72], [82, 86], [46, 86], [34, 72], [34, 48]])
  }
}

/** La texture de l'icône d'un type de liaison (dessinée une fois, gardée). */
export const linkIconOf = (kind: LinkKind): THREE.CanvasTexture => {
  const known = textures.get(kind)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = SIZE
  canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (ctx) draw(ctx, kind)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  textures.set(kind, texture)
  return texture
}
