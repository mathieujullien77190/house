import * as THREE from 'three'
import { SONG } from './pose'

/** Une note part toutes les 0,45 s, monte pendant 1,8 s et s'efface ; cinq notes au plus à la fois. */
const NOTE = { every: 0.45, life: 1.8, count: 5 }

/** Les deux signes (♪, ♫), dessinés une fois pour tous les oiseaux ; null si le canevas ne se dessine pas. */
let signs: THREE.CanvasTexture[] | null | undefined
const signsOf = (): THREE.CanvasTexture[] | null => {
  if (signs !== undefined) return signs
  const maps: THREE.CanvasTexture[] = []
  for (const sign of ['♪', '♫']) {
    const canvas = document.createElement('canvas')
    canvas.width = 96
    canvas.height = 96
    const paint = canvas.getContext('2d')
    if (!paint) {
      signs = null
      return signs
    }
    paint.font = 'bold 84px "Segoe UI Symbol", "Arial Unicode MS", serif'
    paint.textAlign = 'center'
    paint.textBaseline = 'middle'
    paint.fillStyle = '#2b2a3c'
    paint.fillText(sign, 48, 52)
    maps.push(new THREE.CanvasTexture(canvas))
  }
  signs = maps
  return signs
}

/**
 * Les notes de musique qui montent du bec d'un oiseau quand il chante : des `Sprite` ajoutés à `group` (le repère de la scène). `update(t, from, heading, size)` :
 * `t` est l'horloge du chant (0 : il ne chante pas), `from` le bout du bec, `heading` le cap de l'oiseau, `size` la taille d'une note (m).
 */
export const createNotes = (group: THREE.Object3D): ((t: number, from: THREE.Vector3, heading: number, size: number) => void) => {
  const maps = signsOf()
  const notes = Array.from({ length: NOTE.count }, () => {
    const note = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false }))
    note.visible = false
    group.add(note)
    return note
  })
  return (t, from, heading, size) => {
    const ahead = new THREE.Vector3(-Math.cos(heading), 0, Math.sin(heading))
    notes.forEach((note, rank) => {
      const index = Math.floor(t / NOTE.every) - rank
      const born = index * NOTE.every
      const age = t - born
      const phrase = born % SONG
      // (Seulement pendant que le bec est ouvert : 2,5 s de chaque phrase.)
      note.visible = maps !== null && t > 0 && index >= 0 && age < NOTE.life && phrase > 0.25 && phrase < 2.5
      if (!note.visible || !maps) return
      note.position.copy(from).addScaledVector(ahead, size * (0.4 + 0.4 * age))
      note.position.y += size * (0.6 + 2.2 * age)
      note.position.addScaledVector(new THREE.Vector3(ahead.z, 0, -ahead.x), size * 0.65 * Math.sin(index * 2.4 + age * 3))
      note.material.map = maps[index % 2]
      note.material.opacity = Math.min(1, age * 6) * (1 - age / NOTE.life)
      note.scale.setScalar(size * (1 + 0.4 * age))
    })
  }
}
