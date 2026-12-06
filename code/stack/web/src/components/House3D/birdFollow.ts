import * as THREE from 'three'
import type { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { Flock, LiveBird } from '@/components/House3D/garden/birds'
import { SPECIES } from '@/components/House3D/garden/birds/constants'

/** La cible d'un animal : une boule autour du milieu de son corps (parts de sa longueur : hauteur au-dessus des pieds, rayon), jamais moins de 40 px à l'écran. */
const BODY = { up: 0.35, radius: 0.7 }
const CLICK_PX = 40
/** Suivi, la vue se tient à 1,50 m de lui, ou à trois fois sa longueur s'il est grand (le renard). */
const FOLLOW = { least: 1.5, lengths: 3 }

interface BirdFollowDeps {
  camera: THREE.PerspectiveCamera
  controls: OrbitControls
  canvas: HTMLCanvasElement
  flock: Flock
  invalidate: () => void
}

/**
 * Suivre un oiseau du jardin : `under` dit si ce point de l'écran (pixels de la fenêtre) est sur un oiseau montré, `click` est appelé à chaque clic sans glisser
 * (vrai : sur un oiseau), `step` déplace la vue d'autant que l'oiseau suivi (après chaque image des oiseaux), `release` le lâche.
 */
export interface BirdFollow {
  under: (x: number, y: number) => boolean
  click: (hit: boolean) => void
  step: () => void
  release: () => void
}

/**
 * Un clic sur un oiseau (ou le renard) amène la vue près de lui (`FOLLOW`) et la fait le suivre (en vol comme posé) ; un clic sur lui, ou ailleurs, le lâche ; un clic sur un autre
 * oiseau passe à celui-là. Lâché, le pivot de la vue reprend la distance qu'il avait avant (à 1,50 m du pivot, le déplacement à la souris serait minuscule).
 */
export const createBirdFollow = ({ camera, controls, canvas, flock, invalidate }: BirdFollowDeps): BirdFollow => {
  // `following` : l'oiseau suivi, `followed` : où il était à l'image d'avant ; `aimed` : celui sous le dernier point demandé ; `reach` : la distance au pivot d'avant.
  let following: LiveBird | null = null
  let aimed: LiveBird | null = null
  let reach = 0
  const followed = new THREE.Vector3()
  const release = (): void => {
    if (!following) return
    following = null
    const ahead = controls.target.clone().sub(camera.position).normalize()
    controls.target.copy(camera.position).addScaledVector(ahead, reach)
    controls.update()
  }
  return {
    under: (x, y) => {
      const frame = canvas.getBoundingClientRect()
      aimed = null
      // Parmi ceux dont la cible contient le point, le plus près de son milieu (en part de sa cible).
      let best = 1
      for (const bird of flock.group.visible ? flock.birds : []) {
        const { length } = SPECIES[bird.kind]
        const middle = bird.position.clone().setY(bird.position.y + length * BODY.up)
        const depth = camera.position.distanceTo(middle)
        const at = middle.project(camera)
        const size = ((length * BODY.radius) / (depth * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2))) * (frame.height / 2)
        const away = Math.hypot(frame.left + ((at.x + 1) / 2) * frame.width - x, frame.top + ((1 - at.y) / 2) * frame.height - y) / Math.max(CLICK_PX, size)
        if (at.z < 1 && away < best) {
          best = away
          aimed = bird
        }
      }
      return aimed !== null
    },
    // (Appelé juste après `under` au même point : `aimed` est l'oiseau cliqué.)
    click: (hit) => {
      const next = hit && aimed !== following ? aimed : null
      if (!next) {
        release()
        invalidate()
        return
      }
      if (!following) reach = camera.position.distanceTo(controls.target)
      following = next
      const back = camera.position.clone().sub(controls.target).setLength(Math.max(FOLLOW.least, SPECIES[following.kind].length * FOLLOW.lengths))
      controls.target.copy(following.position)
      camera.position.copy(following.position).add(back)
      followed.copy(following.position)
      controls.update()
      invalidate()
    },
    step: () => {
      if (!following) return
      const move = following.position.clone().sub(followed)
      controls.target.add(move)
      camera.position.add(move)
      followed.copy(following.position)
    },
    release,
  }
}
