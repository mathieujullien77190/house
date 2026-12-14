import * as THREE from 'three'
import { framedPicture } from '@house/objects/decor'
import { sideboard as sideboardUnit } from '@house/objects/living'
import { chromecast, googleMini, tvPlayer } from '@house/objects/devices'
import { plushFish, pouf, television, tvStand } from '@house/objects/home'
import { spread } from '@/components/House3D/place'
import { LAYOUT, ROOM, SCREEN_OFF } from '@/components/House3D/constants'
import type { FurnitureMaterials } from '@/components/House3D/materials'
import { box, cylinder, fused, standard } from '@/components/House3D/primitives'
import { photoTexture } from '@/components/House3D/textures'

/** La télé au mur, son meuble bas en métal vieilli à portes vitrées, le pouf tressé, un cadre posé au sol et un tabouret en rotin, le long du mur ouest. */
export const tvCorner = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  const wall = ROOM.zMin
  const { x, width } = LAYOUT.tv
  // La télé au mur, sa dalle éteinte. L'écran est marqué `userData.tv` : il se clique et montre alors la vue d'une caméra de la scène (`tv.ts`).
  const screen = television({ width, frame: m.black, screen: SCREEN_OFF })
  screen.position.set(x, 1.4, wall)
  screen.children[1].userData.tv = true
  group.add(screen)
  // La Chromecast (appareil `chromecast` de la box), branchée à l'arrière de la télé : elle dépasse sous son bord.
  const dongle = chromecast()
  dongle.position.set(x + width / 2 - 0.12, 1.03, wall + 0.005)
  dongle.userData.solid = true
  group.add(dongle)
  // La petite peluche jaune posée sur la télé.
  const plush = plushFish(m)
  plush.position.set(x + 0.02, 1.76, wall + 0.045)
  group.add(plush)
  // Le meuble télé : une caisse de métal sombre sur quatre pieds en fer plat, un plateau de vieux bois serti dans son cadre, et trois portes
  // (deux carreaux de verre en haut, un panneau de bois en bas) aux coins rivetés.
  const stand = { width: 1.75, depth: 0.42, height: 0.5, legs: 0.1 }
  const standZ = wall + stand.depth / 2 + 0.02
  const cabinet = tvStand(m)
  cabinet.position.set(x, 0, standZ)
  group.add(cabinet)
  // Dans le meuble, derrière les portes de verre : la box de la télé (le Freebox Player, un boîtier noir de 19 × 4,5 × 19 cm). Marquée `userData.tvBox` : en blanc plein en vue Matrix, et un clic tire un trait vers la télé (branchée par câble).
  const player = tvPlayer()
  player.userData.tvBox = true
  player.position.set(x - 0.35, stand.legs + 0.0275, standZ)
  group.add(player)
  // Devant la télé, à plat sur le plateau et côte à côte, la pointe vers l'écran : la télécommande de la Freebox (noire, 4,4 × 16,5 cm,
  // son anneau de navigation rond et la touche du milieu, gris clair, vers le haut) et celle de la télé (noire, plus longue, 4,6 × 21 cm,
  // une grille de petites touches gris clair). Chacune : son corps noir, et ses touches fondues en un objet.
  const plate = stand.height + 0.012
  const freeboxX = x - 0.07
  const freeboxZ = wall + 0.3
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0028, 6, 24).rotateX(Math.PI / 2), m.shutter)
  ring.position.set(freeboxX, plate + 0.017, freeboxZ - 0.035)
  const middleKey = cylinder(0.0065, 0.0065, 0.003, m.shutter, freeboxX, plate + 0.0165, freeboxZ - 0.035, 14)
  const freeboxKeys = [-0.012, 0, 0.012].map((dx) => box(0.008, 0.003, 0.006, m.shutter, freeboxX + dx, plate + 0.0165, freeboxZ + 0.01))
  group.add(box(0.044, 0.016, 0.165, m.black, freeboxX, plate + 0.008, freeboxZ), fused([ring, middleKey, ...freeboxKeys], m.shutter))
  const tvRemoteX = x + 0.02
  const tvRemoteZ = wall + 0.29
  const tvKeys: THREE.Mesh[] = []
  for (let row = 0; row < 7; row += 1) for (const dx of [-0.013, 0, 0.013]) tvKeys.push(box(0.008, 0.003, 0.006, m.shutter, tvRemoteX + dx, plate + 0.0165, tvRemoteZ - 0.075 + row * 0.018))
  group.add(box(0.046, 0.015, 0.21, m.black, tvRemoteX, plate + 0.0075, tvRemoteZ), fused(tvKeys, m.shutter))
  const seat = pouf(m)
  seat.position.set(LAYOUT.pouf.x, 0, LAYOUT.pouf.z)
  group.add(seat)
  // À gauche de la télé : le puzzle japonais dans son cadre noir, posé sur le tabouret et appuyé au mur (ciel rose, brume bleue, pré vert, cartouche rouge),
  // et dessous le tabouret en rotin à coussin crème.
  // Sur le bout gauche du meuble télé : l'enceinte Google Home Mini (un galet de tissu anthracite) et un aloès dans son pot gris foncé.
  // L'enceinte est marquée `userData.googleHome` : en blanc plein en vue Matrix, reliée à la box par le WiFi.
  const endX = x - stand.width / 2
  const mini = googleMini({ color: 0x3a3d42 })
  mini.userData.googleHome = true
  mini.position.set(endX + 0.12, stand.height, wall + 0.12)
  const potGrey = standard(0x35373b, 0.9)
  group.add(mini, cylinder(0.055, 0.042, 0.1, potGrey, endX + 0.27, stand.height + 0.05, wall + 0.11))
  for (let leaf = 0; leaf < 9; leaf += 1) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.016, 0.2, 5), m.plant)
    const turn = (leaf * Math.PI * 2) / 9
    const lean = leaf % 3 === 0 ? 0.25 : 0.75
    blade.position.set(endX + 0.27 + Math.sin(turn) * 0.07 * lean, stand.height + 0.1 + 0.09 * Math.cos(lean), wall + 0.11 + Math.cos(turn) * 0.07 * lean)
    blade.rotation.set(Math.cos(turn) * lean, 0, -Math.sin(turn) * lean)
    group.add(blade)
  }
  const leftX = x - 1.17
  const picture = new THREE.Group()
  picture.position.set(leftX, 0.795, wall + 0.15)
  picture.rotation.x = -0.35
  // Sa photo (`public/house3d/fuji.jpg`).
  const fuji = photoTexture('fuji.jpg')
  const fujiFace = new THREE.MeshStandardMaterial({ map: fuji, roughness: 0.75 })
  picture.add(...framedPicture(fujiFace, { wide: 0.58, tall: 0.82, frame: m.black, at: 0, imageAt: 0.012, image: [0.55, 0.79] }).children)
  group.add(picture)
  group.add(cylinder(0.2, 0.22, 0.34, m.wickerDark, leftX, 0.17, wall + 0.32), cylinder(0.2, 0.2, 0.07, standard(0xe6d8bd, 0.95), leftX, 0.375, wall + 0.32))
  return group
}

/**
 * Le buffet du salon, contre le mur des baies entre le rideau et la bibliothèque : une carcasse de métal noir sur quatre pieds, un plateau de
 * vieux bois, et trois portes à panneau de bois surmonté de deux carreaux de verre.
 */
export const sideboard = (m: FurnitureMaterials): THREE.Group => {
  const group = new THREE.Group()
  const { z, width, depth, height } = LAYOUT.sideboard
  spread(group, sideboardUnit(m, { width, depth, height }), ROOM.xMin + depth / 2 + 0.02, 0, z)
  return group
}
