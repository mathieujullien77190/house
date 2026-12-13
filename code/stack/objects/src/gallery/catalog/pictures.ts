import * as THREE from 'three'
import city from '../../../../web/public/house3d/city.jpg'
import cows from '../../../../web/public/house3d/cows.jpg'
import fuji from '../../../../web/public/house3d/fuji.jpg'
import puzzle from '../../../../web/public/house3d/puzzle.jpg'
import sea from '../../../../web/public/house3d/sea.png'
import shore from '../../../../web/public/house3d/shore.jpg'
import flamingo from '../../../../web/public/house3d/wc-flamingo.jpg'
import pagoda from '../../../../web/public/house3d/pagoda.jpg'
import mountain from '../../../../web/public/house3d/mountain.jpg'
import ink from '../../../../web/public/house3d/wc-ink.jpg'
import owl from '../../../../web/public/house3d/wc-owl.jpg'
import plants from '../../../../web/public/house3d/wc-plants.jpg'
import waxwing from '../../../../web/public/house3d/wc-waxwing.jpg'
import { framedPicture, pinnedPuzzle, type FramedPictureOptions } from '../../builders/decor'
import { standard } from '../../builders/primitives'

// Les tableaux de la maison : leurs photos sont celles de la WebApp (`web/public/house3d/`), leurs cotes celles de la scène.

interface Picture {
  name: string
  url: string
  /** La couleur du cadre de la maison ; absente : sans cadre. */
  frame?: number
  options: FramedPictureOptions
  /** Sans cadre : tenu par des équerres de bois (`frame` est leur couleur). */
  pinned?: boolean
}

const WOOD = 0xc08a4a
const ACACIA = 0xa0622f

/** Un cadre d'acacia à fond blanc, comme ceux des WC. */
const matted = (name: string, url: string, wide: number, tall: number): Picture => ({ name, url, frame: ACACIA, options: { wide, tall, imageAt: 0.024, image: [wide - 0.06, tall - 0.06] } })

export const PICTURES: Record<string, Picture> = {
  city: { name: 'La ville vue du ciel', url: city, frame: WOOD, options: { wide: 0.9, tall: 0.6, imageAt: 0.021, image: [0.85, 0.55] } },
  puzzle: { name: 'La boutique de fleurs (puzzle)', url: puzzle, frame: WOOD, options: { wide: 0.8, tall: 0.58, image: [0.72, 0.5] } },
  sea: { name: 'La mer (puzzle sans cadre)', url: sea, options: { wide: 0.9, tall: 0.66, imageAt: 0 } },
  pagoda: { name: 'La pagode à la lune rouge (puzzle)', url: pagoda, frame: 0x8a5434, pinned: true, options: { wide: 0.5, tall: 0.7 } },
  mountain: { name: 'La montagne au soleil couchant (puzzle)', url: mountain, frame: WOOD, options: { wide: 0.8, tall: 0.585, imageAt: 0.021, image: [0.72, 0.505] } },
  fuji: { name: 'Le puzzle japonais', url: fuji, frame: 0x15171a, options: { wide: 0.58, tall: 0.82, image: [0.55, 0.79] } },
  shore: { name: 'Le bord de mer', url: shore, frame: 0x8d8794, options: { wide: 0.4, tall: 0.33, imageAt: 0.0205 } },
  cows: { name: 'Les races de vaches', url: cows, frame: WOOD, options: { wide: 0.16, tall: 0.21, depth: 0.015, at: 0.008, imageAt: 0.0165, image: [0.115, 0.161] } },
  flamingo: matted('Les flamants', flamingo, 0.3, 0.2),
  waxwing: matted('Les jaseurs', waxwing, 0.4, 0.55),
  ink: matted('L’oiseau à l’encre', ink, 0.16, 0.22),
  plants: matted('Les herbes au papillon', plants, 0.36, 0.44),
  owl: matted('Le hibou grand-duc', owl, 0.26, 0.32),
}

/** Une photo n'est chargée qu'une fois : l'export la trouve déjà là. */
const loaded = new Map<string, THREE.Texture>()
const textureOf = (url: string): THREE.Texture => {
  let texture = loaded.get(url)
  if (!texture) {
    texture = new THREE.TextureLoader().load(url)
    texture.colorSpace = THREE.SRGBColorSpace
    loaded.set(url, texture)
  }
  return texture
}

/** Un tableau de la maison, son cadre à la couleur voulue. */
export const picture = (key: string, frame?: number): THREE.Group => {
  const { url, options, frame: own, pinned } = PICTURES[key]
  const face = new THREE.MeshStandardMaterial({ map: textureOf(url), roughness: 0.75, alphaTest: own === undefined ? 0.5 : 0 })
  const mat = own === ACACIA ? standard(0xf4f4f1, 0.6) : null
  if (pinned) return pinnedPuzzle(face, { wide: options.wide, tall: options.tall, wood: standard(frame ?? (own as number), 0.7) })
  return framedPicture(face, { ...options, mat, frame: frame === undefined ? null : standard(frame, 0.6) })
}
