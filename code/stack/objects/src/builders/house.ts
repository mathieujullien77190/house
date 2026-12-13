import { lib } from './tag'
import * as THREE from 'three'
import { box, bulbBall, cylinder, fixtureBulb, standard } from './primitives'

/**
 * La lanterne de l'entrée : une platine blanche en cartouche, un bras courbe, et la lanterne à quatre pans (verre dépoli éclairé, armature sombre, toit en
 * pyramide et pointe). Son ampoule est un luminaire (`fixtureBulb`). L'origine est la platine, contre le mur ; elle regarde vers +z.
 */
export const entryLantern = lib(({ color = 0x26282a }: { color?: number } = {}): THREE.Group => {
  const lantern = new THREE.Group()
  const dark = standard(color, 0.5, 0.3)
  const white = standard(0xf1efe8, 0.6)
  lantern.add(box(0.2, 0.15, 0.025, white, 0, 0, 0.0125), box(0.04, 0.04, 0.09, dark, 0, 0.0, 0.07))
  // Les vitres : transparentes, pour voir l'ampoule et sa couleur.
  const glass = new THREE.MeshStandardMaterial({ color: 0xe9eee8, roughness: 0.1, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.26, 4, 1, true), glass)
  body.rotation.y = Math.PI / 4
  body.position.set(0, 0.2, 0.16)
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.09, 4), dark)
  roof.rotation.y = Math.PI / 4
  roof.position.set(0, 0.375, 0.16)
  lantern.add(body, roof, box(0.014, 0.05, 0.014, dark, 0, 0.44, 0.16), box(0.14, 0.02, 0.14, dark, 0, 0.06, 0.16))
  for (const corner of [0, 1, 2, 3]) lantern.add(box(0.012, 0.26, 0.012, dark, Math.cos(corner * (Math.PI / 2)) * 0.063, 0.2, 0.16 + Math.sin(corner * (Math.PI / 2)) * 0.063))
  const bulb = fixtureBulb(bulbBall(0.05, 0, 0.2, 0.16))
  // Pas de culot ici : entre ces quatre vitres, il remplirait la lanterne et cacherait la couleur.
  bulb.clear()
  lantern.add(bulb)
  return lantern
})

/** La taille et les teintes d'une descente d'eau : son haut et son bas (m, comptés du sol de la maison), son tuyau, ses colliers. */
export interface DownpipeOptions {
  top?: number
  bottom?: number
  color?: number
  collarColor?: number
}

/**
 * Une descente d'eau, contre son mur : un tuyau beige qui tombe du haut du mur (un coude), tenu par des colliers, avec un coude au pied qui rentre dans le sol,
 * et en haut un bout de chéneau. L'origine est l'axe du tuyau, à la hauteur du sol de la maison.
 */
export const downpipe = lib(({ top = 2.26, bottom = -0.43, color = 0xd8c8a6, collarColor = 0xc4b38f }: DownpipeOptions = {}): THREE.Group => {
  const group = new THREE.Group()
  const beige = standard(color, 0.55)
  const collar = standard(collarColor, 0.6)
  group.add(cylinder(0.045, 0.045, top - bottom, beige, 0, (top + bottom) / 2, 0, 14))
  const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), beige)
  elbow.position.set(0, top, 0)
  group.add(elbow)
  // En haut, juste au-dessus de la descente : un bout de chéneau (un U de 50 cm le long du mur, fermé aux deux bouts), pour montrer ce que c'est.
  const channel = { x: 0.013, y: top + 0.05, wide: 0.12, tall: 0.07, long: 0.5, skin: 0.012 }
  group.add(box(channel.wide, channel.skin, channel.long, beige, channel.x, channel.y, 0))
  for (const side of [-1, 1]) {
    group.add(
      box(channel.skin, channel.tall, channel.long, beige, channel.x + (side * (channel.wide - channel.skin)) / 2, channel.y + channel.tall / 2, 0),
      box(channel.wide, channel.tall, channel.skin, beige, channel.x, channel.y + channel.tall / 2, (side * (channel.long - channel.skin)) / 2),
    )
  }
  for (const y of [top - 0.4, 1.4, 0.35]) group.add(cylinder(0.052, 0.052, 0.035, collar, 0, y, 0, 14))
  const foot = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), beige)
  foot.position.set(0, bottom, 0)
  group.add(foot, cylinder(0.045, 0.045, 0.14, beige, 0, bottom - 0.07, 0, 14))
  return group
})

/**
 * Le groupe extérieur de la pompe à chaleur : un caisson blanc sur deux plots noirs, sa grille ronde en façade. Un appareil de la maison : `userData.solid`
 * (blanc plein en vue Matrix), `userData.heatPump` (la box y tire un trait), `userData.temperatureId` (l'étiquette du dehors). L'origine est le milieu du caisson.
 */
export const heatPumpUnit = lib(({ color = 0xf2f2ee, iron = standard(0x2a2d31, 0.6, 0.4) }: { color?: number; iron?: THREE.Material } = {}): THREE.Group => {
  const unit = new THREE.Group()
  unit.userData.solid = true
  unit.userData.heatPump = true
  unit.userData.temperatureId = 'outside'
  unit.add(box(0.85, 0.6, 0.33, standard(color, 0.5), 0, 0, 0))
  for (const side of [-1, 1]) unit.add(box(0.1, 0.08, 0.4, iron, side * 0.28, -0.34, 0))
  const grille = cylinder(0.24, 0.24, 0.012, standard(0x9da1a6, 0.5, 0.4), -0.1, 0, 0.17, 28)
  grille.rotation.x = Math.PI / 2
  unit.add(grille)
  return unit
})
