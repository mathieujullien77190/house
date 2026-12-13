import * as THREE from 'three'
import { box, standard } from './primitives'
import { lib } from './tag'

// Les appareils ménagers posés au sol. Origine au sol, au milieu ; le devant vers +z.

/** La machine à laver, 60 × 60 cm, hublot compris : la caisse, le bandeau et son bouton, le bac à lessive, le hublot. */
export const washingMachine = lib(({ side = 0.6, tall = 0.85 }: { side?: number; tall?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const [white, dark] = [standard(0xf4f4f2, 0.5), standard(0x2a2c2f, 0.5, 0.5)]
  // La caisse fait 2 cm de moins que le total : le hublot et le bouton dépassent d'autant.
  const body = side - 0.02
  const front = body - side / 2
  group.add(box(side, tall, body, white, 0, tall / 2, body / 2 - side / 2))
  group.add(box(side - 0.04, 0.1, 0.006, dark, 0, tall - 0.07, front + 0.003), box(0.16, 0.06, 0.008, white, -0.17, tall - 0.07, front + 0.008))
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 20), white)
  knob.rotation.x = Math.PI / 2
  knob.position.set(0.12, tall - 0.07, front + 0.01)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.025, 10, 32), dark)
  ring.scale.z = 0.4
  ring.position.set(0, 0.42, front + 0.009)
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.15, 32), dark)
  glass.position.set(0, 0.42, front + 0.004)
  group.add(knob, ring, glass)
  return group
})

/** Le radiateur qu'on transporte : un corps blanc à ailettes sur deux pieds, un bandeau de commande et son voyant (le dernier enfant, qui garde son matériau). */
export const portableHeater = lib(({ color = 0xeeeeea }: { color?: number } = {}): THREE.Group => {
  const group = new THREE.Group()
  const [white, dark] = [standard(color, 0.5), standard(0x2a2c2f, 0.6)]
  group.add(box(0.42, 0.4, 0.1, white, 0, 0.27, 0), box(0.42, 0.05, 0.12, dark, 0, 0.495, 0))
  for (let fin = 0; fin < 7; fin += 1) group.add(box(0.012, 0.36, 0.13, white, -0.18 + fin * 0.06, 0.27, 0))
  for (const side of [-1, 1]) group.add(box(0.04, 0.07, 0.2, dark, side * 0.17, 0.035, 0))
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), new THREE.MeshBasicMaterial({ color: 0x4a4640 }))
  led.position.set(0.16, 0.5, 0.062)
  group.add(led)
  return group
})
