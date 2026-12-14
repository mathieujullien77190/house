import * as THREE from 'three'
import type { ClaudeKind } from '@/types'

/**
 * La couleur d'un warning : celle de la catégorie vue par Claude (humain rouge, oiseau cyan, chat jaune, autre animal marron, autre fuchsia),
 * violet (des yeux vus pendant le mouvement, étiquette `eyes`), orange (un mouvement ordinaire).
 */
export type MotionKind = ClaudeKind | 'eyes' | 'motion'

/** Les couleurs des warnings, les mêmes que les blocs de la frise (`MARKER_CLAUDE_CLASS` de `@house/ui`). */
export const WARNING_COLORS: Record<MotionKind, string> = {
  person: '#ef4444',
  bird: '#22d3ee',
  cat: '#facc15',
  animal: '#8b5a2b',
  other: '#e879f9',
  eyes: '#a855f7',
  motion: '#ff9a1f',
}

/** Le warning d'une caméra : la couleur de son dernier clip non lu, et ce clip (qu'un clic ouvre). */
export interface MotionWarning {
  kind: MotionKind
  id: string
}

export interface MotionWarnings {
  /** Le warning de chaque caméra qui a vu du mouvement (par nom) ; une caméra absente n'en montre pas. */
  apply: (warnings: Record<string, MotionWarning>) => void
  /** Les sprites, pour les clics (`userData.warning` : la caméra et le clip). */
  sprites: THREE.Sprite[]
}

/** Dessine un triangle d'alerte de la couleur donnée, un « ! » noir au milieu, bordé de noir. */
const drawWarning = (canvas: HTMLCanvasElement, color: string): void => {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const size = canvas.width
  ctx.clearRect(0, 0, size, size)
  ctx.beginPath()
  ctx.moveTo(size / 2, size * 0.08)
  ctx.lineTo(size * 0.94, size * 0.88)
  ctx.lineTo(size * 0.06, size * 0.88)
  ctx.closePath()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 10
  ctx.strokeStyle = '#000000'
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fill()
  ctx.fillStyle = '#000000'
  ctx.font = 'bold 72px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('!', size / 2, size * 0.58)
}

/**
 * Au-dessus de chaque caméra de la scène (le groupe marqué `userData.camera`), un warning caché. Comme les étiquettes de température, c'est un `Sprite` :
 * il fait toujours face à l'utilisateur, de quelque côté qu'il regarde, et se voit à travers les murs ; dans les deux vues (normale et Matrix).
 */
export const createMotionWarnings = (root: THREE.Object3D): MotionWarnings => {
  const warnings = new Map<string, { sprite: THREE.Sprite; canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; shown: string }>()
  const cameras: THREE.Object3D[] = []
  root.traverse((object) => {
    if (typeof object.userData.camera === 'string') cameras.push(object)
  })
  for (const object of cameras) {
    const name = object.userData.camera as string
    if (warnings.has(name)) continue
    const canvas = document.createElement('canvas')
    canvas.width = 128
    canvas.height = 128
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true }))
    sprite.scale.set(0.55, 0.55, 1)
    sprite.renderOrder = 11
    sprite.visible = false
    root.add(sprite)
    root.worldToLocal(object.getWorldPosition(sprite.position)).add(new THREE.Vector3(0, 0.5, 0))
    warnings.set(name, { sprite, canvas, texture, shown: '' })
  }
  return {
    apply: (shown) => {
      for (const [name, warning] of warnings) {
        const item = shown[name] as MotionWarning | undefined
        warning.sprite.visible = item !== undefined
        warning.sprite.userData.warning = item === undefined ? undefined : { camera: name, id: item.id }
        if (item === undefined || item.kind === warning.shown) continue
        warning.shown = item.kind
        drawWarning(warning.canvas, WARNING_COLORS[item.kind])
        warning.texture.needsUpdate = true
      }
    },
    sprites: [...warnings.values()].map((warning) => warning.sprite),
  }
}

export interface OpeningWarnings {
  /** Les emplacements à signaler (ouverts pendant une absence). */
  apply: (ids: string[]) => void
  /** Les emplacements ouverts (`userData.open`, bleu ciel en vue Matrix). */
  open: (ids: string[]) => void
}

/** Au-dessus de chaque détecteur d'ouverture (`userData.opening`), un warning rouge caché, visible à travers les murs comme ceux des caméras. */
export const createOpeningWarnings = (root: THREE.Object3D): OpeningWarnings => {
  const sensors: THREE.Object3D[] = []
  root.traverse((object) => {
    if (typeof object.userData.opening === 'string') sensors.push(object)
  })
  if (sensors.length === 0) return { apply: () => {}, open: () => {} }
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  drawWarning(canvas, WARNING_COLORS.person)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const material = new THREE.SpriteMaterial({ map: texture, depthTest: false, transparent: true })
  root.updateMatrixWorld(true)
  const warnings = sensors.map((sensor) => {
    const sprite = new THREE.Sprite(material)
    sprite.scale.set(0.55, 0.55, 1)
    sprite.renderOrder = 11
    sprite.visible = false
    root.add(sprite)
    root.worldToLocal(sensor.getWorldPosition(sprite.position)).add(new THREE.Vector3(0, 0.4, 0))
    return { id: sensor.userData.opening as string, sprite }
  })
  return {
    apply: (ids) => {
      for (const { id, sprite } of warnings) sprite.visible = ids.includes(id)
    },
    open: (ids) => {
      for (const sensor of sensors) sensor.userData.open = ids.includes(sensor.userData.opening as string)
    },
  }
}
