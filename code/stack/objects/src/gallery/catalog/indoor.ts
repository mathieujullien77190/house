import * as THREE from 'three'
import { portableHeater, washingMachine } from '../../builders/appliances'
import { armchair, coffeeTable, diningChair, fridge, sofa, strawChair } from '../../builders/furniture'
import { bistroTable, pantryBox, pantryJar, plushFish, pouf, rolledTowel, spiceJars, television, tvStand, wallClock } from '../../builders/home'
import { downpipe, entryLantern, heatPumpUnit } from '../../builders/house'
import { barCorner, cornerTray, cuttingBoard, kettle, kettleHandle, microwave, toaster, wifiExtender } from '../../builders/kitchen'
import { livingMaterials } from '../../builders/materials'
import { hueSensor, standard, wallSocket, wallSwitch } from '../../builders/primitives'
import { reolinkCamera } from '../../builders/reolink'
import { color, entry, flagOf, hexOf, numberOf, range, seed, select, textOf, toggle } from './params'
import type { Entry } from './types'

const house = entry('Maison')
const domotics = entry('Domotique')
const kitchen = entry('Cuisine')
const furniture = entry('Salon')

const FRONT = new THREE.Vector3(0, 0, 1)

const wallPlate = (kind: string): THREE.Group => (kind === 'socket' ? wallSocket(0, 0, 0, FRONT) : wallSwitch(0, 0, 0, FRONT, kind === 'double' ? 2 : 1))

const motionSensor = (): THREE.Group => {
  const group = new THREE.Group()
  group.add(...hueSensor(standard(0xf4f4f1, 0.5), standard(0x15171a, 0.3), new THREE.Vector3(), FRONT))
  return group
}

const fullKettle = (tint: number): THREE.Group => {
  const group = kettle({ color: tint })
  group.add(kettleHandle())
  return group
}

export const LANTERN: Entry = entry('Luminaires')('lantern', 'Lanterne d’entrée', [color('color', 'Armature', 0x26282a)], (v) => entryLantern({ color: hexOf(v, 'color') }))

export const HOUSE: Entry[] = [
  house('washer', 'Machine à laver', [], () => washingMachine()),
  house('heater', 'Radiateur d’appoint', [color('color', 'Couleur', 0xeeeeea)], (v) => portableHeater({ color: hexOf(v, 'color') })),
  house('towel', 'Serviette roulée', [color('color', 'Tissu', 0x5a1f45)], (v) => rolledTowel({ color: hexOf(v, 'color') })),
  domotics('camera', 'Caméra Reolink', [color('color', 'Couleur', 0xf2f2ee)], (v) => reolinkCamera({ color: hexOf(v, 'color') })),
  house('downpipe', 'Descente d’eau', [range('height', 'Hauteur (m)', 2.69, 1, 5, 0.01), color('color', 'Tuyau', 0xd8c8a6), color('collar', 'Colliers', 0xc4b38f)], (v) =>
    downpipe({ top: numberOf(v, 'height') - 0.43, color: hexOf(v, 'color'), collarColor: hexOf(v, 'collar') }),
  ),
  house('plate', 'Plaque murale', [select('kind', 'Modèle', [['socket', 'Prise'], ['single', 'Interrupteur'], ['double', 'Double interrupteur']])], (v) => wallPlate(textOf(v, 'kind'))),
  domotics('motion', 'Détecteur de mouvement', [], motionSensor),
  domotics('heatpump', 'Pompe à chaleur', [color('color', 'Caisson', 0xf2f2ee)], (v) => heatPumpUnit({ color: hexOf(v, 'color') })),
]

export const KITCHEN: Entry[] = [
  kitchen('bistro', 'Table de cuisine', [], () => bistroTable()),
  kitchen('spices', 'Pots à épices', [range('count', 'Pots', 17, 1, 30, 1)], (v) => spiceJars({ count: numberOf(v, 'count') })),
  kitchen('jar', 'Bocal du cellier', [color('color', 'Contenu', 0xd9c9a0), range('tall', 'Hauteur (m)', 0.18, 0.08, 0.3, 0.01)], (v) => pantryJar({ color: hexOf(v, 'color'), tall: numberOf(v, 'tall') })),
  kitchen('box', 'Boîte du cellier', [color('color', 'Couleur', 0xc98a4a), range('tall', 'Hauteur (m)', 0.2, 0.08, 0.3, 0.01)], (v) => pantryBox({ color: hexOf(v, 'color'), tall: numberOf(v, 'tall') })),
  kitchen('clock', 'Horloge', [], () => wallClock()),
  kitchen('fridge', 'Réfrigérateur à aimants', [range('magnets', 'Aimants', 18, 0, 40, 1), seed(44)], (v) => fridge(livingMaterials(), { magnets: numberOf(v, 'magnets'), seed: numberOf(v, 'seed') })),
  kitchen('microwave', 'Micro-ondes', [color('color', 'Couleur', 0xf1f1ee)], (v) => microwave({ color: hexOf(v, 'color') })),
  domotics('repeater', 'Répéteur WiFi', [], wifiExtender),
  kitchen('toaster', 'Grille-pain', [color('color', 'Carrosserie', 0xd5d8dc)], (v) => toaster({ color: hexOf(v, 'color') })),
  kitchen('kettle', 'Bouilloire', [color('color', 'Couleur', 0xa8202b)], (v) => fullKettle(hexOf(v, 'color'))),
  kitchen('board', 'Planche à découper', [color('color', 'Bois', 0xd9b98a)], (v) => cuttingBoard({ color: hexOf(v, 'color') })),
  kitchen('tray', 'Plateau lavande et bananes', [seed(91)], (v) => cornerTray({ seed: numberOf(v, 'seed') })),
  kitchen('bar', 'Coin des couteaux et des épices', [], () => barCorner()),
]

export const FURNITURE: Entry[] = [
  furniture('tvstand', 'Meuble télé', [], () => tvStand()),
  furniture('tv', 'Télé', [range('width', 'Largeur (m)', 1.25, 0.6, 1.8, 0.01)], (v) => television({ width: numberOf(v, 'width') })),
  furniture('pouf', 'Pouf', [], () => pouf()),
  furniture('plush', 'Peluche poisson', [color('color', 'Tissu', 0xf2dc1e)], (v) => plushFish(undefined, { color: hexOf(v, 'color') })),
  furniture('sofa', 'Canapé d’angle', [color('color', 'Tissu', 0x4a3128)], (v) => sofa(livingMaterials(), { color: hexOf(v, 'color') })),
  furniture('armchair', 'Fauteuil colonial', [color('color', 'Cuir', 0x6b3a22)], (v) => armchair(livingMaterials(), { color: hexOf(v, 'color') })),
  furniture('coffeetable', 'Table basse', [toggle('laptop', 'Ordinateur portable', true)], (v) => coffeeTable(livingMaterials(), { laptopOn: flagOf(v, 'laptop') })),
  furniture('strawchair', 'Chaise paillée', [color('color', 'Bois', 0x6b4429)], (v) => strawChair(livingMaterials(), { color: hexOf(v, 'color') })),
  furniture('diningchair', 'Chaise de salle à manger', [color('color', 'Tissu', 0xd9822b)], (v) => diningChair(livingMaterials(), { color: hexOf(v, 'color') })),
]
