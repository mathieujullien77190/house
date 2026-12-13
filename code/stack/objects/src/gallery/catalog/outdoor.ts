import * as THREE from 'three'
import { treeBox } from '../../builders/deck'
import { seeded } from '../../builders/primitives'
import { beanPlants, compostHeap, cornerVine, courgettePlant, hollyhock, lettuces, panelVine, raspberryCanes, rustPanel, slatScreen, strawberryPlants, tomatoPlants } from '../../builders/vegetables'
import { raisedBed, rebarTunnel, trellisBed } from '../../builders/beds'
import { forkFeeder, gardenTableSet, loungeMaterials, loungeSeat, loungeTable, pallet, stump, waterTank, wheelieBin } from '../../builders/garden'
import { ipeDeck } from '../../builders/deck'
import { lawnPatch } from '../../builders/grass'
import { laurelBush, roundLaurel } from '../../builders/laurel'
import { mosquitoNet } from '../../builders/mosquitoNet'
import { PERGOLA, pergolaWithWisteria } from '../../builders/pergola'
import { boxwood, bush, choisya, fern, flowerPatch, hydrangea, paleTree, rosemary, wildConifer } from '../../builders/shrubs'
import { cherryTree, clippedTree, medlarTree, peachTree, prunusTree } from '../../builders/trees'
import { color, entry, flagOf, hexOf, numberOf, range, seed, select, size, textOf, toggle } from './params'
import type { Entry, Param, Values } from './types'

const garden = entry('Jardin')
const patch = entry('Potager')

/** Un légume ou une plante du potager, avec son tirage. */
const veg = (id: string, name: string, first: number, build: (rand: () => number) => THREE.Object3D): Entry => patch(id, name, [seed(first)], (v) => build(seeded(numberOf(v, 'seed'))))

/** Le claustra en équerre des cuves et sa vigne. */
const vineCorner = (rand: () => number): THREE.Group => new THREE.Group().add(slatScreen([0, -2.2], [0, 0]), slatScreen([-1.2, 0], [0, 0]), cornerVine(rand))
const plant = entry('Plantes')

/** Un arbre ou une plante qui n'a que son tirage et sa taille. */
const grown = (id: string, name: string, first: number, build: (seed: number) => THREE.Object3D): Entry => plant(id, name, [seed(first), size()], (v) => build(numberOf(v, 'seed')))

/** Le conifère du fond du jardin. */
const conifer = (v: Values): THREE.Object3D => wildConifer(numberOf(v, 'seed'), numberOf(v, 'height'), numberOf(v, 'over'), 0.5)

const laurelColors = (tint: string): number[] | undefined => (tint === 'light' ? [0x7fb552, 0x8fc25a, 0x6aa548] : undefined)

const flowers = (): Param => color('flower', 'Fleurs', 0xf2cf2e)

export const OUTDOOR: Entry[] = [
  garden('treebox', 'Bac de l’arbre', [range('half', 'Demi-côté (m)', 0.5, 0.2, 1, 0.05), range('tall', 'Hauteur (m)', 0.6, 0.2, 1, 0.05)], (v) => treeBox({}, { half: numberOf(v, 'half'), tall: numberOf(v, 'tall') })),
  veg('vinecorner', 'Claustra en équerre et vigne', 251, vineCorner),
  veg('vinepanel', 'Vigne sur treillis', 251, (rand) => new THREE.Group().add(rustPanel(), panelVine(rand))),
  veg('beans', 'Haricots sur treillis', 271, (rand) => new THREE.Group().add(rebarTunnel(), beanPlants(rand))),
  veg('courgette', 'Courgette', 271, courgettePlant),
  veg('tomato', 'Tomates', 271, tomatoPlants),
  veg('strawberry', 'Fraisiers', 271, strawberryPlants),
  veg('lettuce', 'Salades', 271, lettuces),
  veg('raspberry', 'Framboisiers', 263, raspberryCanes),
  veg('hollyhock', 'Rose trémière', 251, hollyhock),
  veg('compost', 'Tas de compost', 251, compostHeap),
  garden(
    'pergola',
    'Pergola et glycine',
    [
      range('length', 'Longueur (m)', PERGOLA.rafters.long, 3, 8, 0.001),
      range('depth', 'Profondeur (m)', PERGOLA.deep, 1.5, 4, 0.01),
      range('height', 'Hauteur (m)', PERGOLA.top, 2, 3.5, 0.005),
      color('color', 'Bois', 0xc9a273),
      toggle('wisteria', 'Glycine', true),
      range('amount', 'Quantité de glycine', 1, 0.25, 2, 0.05),
      seed(83),
    ],
    (v) =>
      pergolaWithWisteria({
        length: numberOf(v, 'length'),
        depth: numberOf(v, 'depth'),
        height: numberOf(v, 'height'),
        color: hexOf(v, 'color'),
        wisteriaOn: flagOf(v, 'wisteria'),
        amount: numberOf(v, 'amount'),
        seed: numberOf(v, 'seed'),
      }),
  ),
  garden('seat', 'Siège de jardin', [range('places', 'Places', 3, 1, 3, 1), color('color', 'Coussins', 0xdccfb4)], (v) => loungeSeat(numberOf(v, 'places'), loungeMaterials(), { color: hexOf(v, 'color') })),
  garden('mosquitonet', 'Moustiquaire', [range('wide', 'Largeur (m)', 3.6, 2, 5, 0.05), range('deep', 'Profondeur (m)', 2.35, 1.5, 4, 0.05), range('tall', 'Hauteur (m)', 2, 1.6, 2.6, 0.05), color('color', 'Voile', 0xffffff)], (v) =>
    mosquitoNet({ wide: numberOf(v, 'wide'), deep: numberOf(v, 'deep'), tall: numberOf(v, 'tall'), color: hexOf(v, 'color') }),
  ),
  garden('deck', 'Terrasse en ipé', [range('width', 'Largeur (m)', 6.34, 4.5, 8, 0.02), range('long', 'Longueur (m)', 4, 4, 6, 0.1), color('color', 'Bois', 0x9a714f)], (v) =>
    ipeDeck({ to: numberOf(v, 'width'), near: numberOf(v, 'long'), color: hexOf(v, 'color') }),
  ),
  garden('lawn', 'Herbe et pâquerettes', [range('side', 'Côté (m)', 1.5, 0.5, 4, 0.1), range('tufts', 'Bouquets d’herbe', 70, 10, 300, 5), range('flowers', 'Pâquerettes', 24, 0, 100, 2), seed(97)], (v) =>
    lawnPatch({ side: numberOf(v, 'side'), tufts: numberOf(v, 'tufts'), flowers: numberOf(v, 'flowers'), seed: numberOf(v, 'seed') }),
  ),
  garden('lowtable', 'Table basse de jardin', [], () => loungeTable()),
  garden('table', 'Table et chaises', [color('color', 'Couleur', 0xf2f2ee), toggle('chairs', 'Chaises', true)], (v) => gardenTableSet({ color: hexOf(v, 'color'), chairs: flagOf(v, 'chairs') })),
  garden(
    'bin',
    'Poubelle à roulettes',
    [
      color('color', 'Bac', 0x7f8388),
      color('lid', 'Couvercle', 0xe6cf3a),
      range('wide', 'Largeur (m)', 0.56, 0.4, 0.9, 0.01),
      range('tall', 'Hauteur (m)', 0.9, 0.5, 1.3, 0.01),
      range('deep', 'Profondeur (m)', 0.5, 0.35, 0.8, 0.01),
      toggle('upturned', 'Retournée', false),
    ],
    (v) => wheelieBin({ color: hexOf(v, 'color'), lidColor: hexOf(v, 'lid'), wide: numberOf(v, 'wide'), tall: numberOf(v, 'tall'), deep: numberOf(v, 'deep'), upturned: flagOf(v, 'upturned') }),
  ),
  garden('pallet', 'Palette', [range('tall', 'Hauteur (m)', 0.14, 0.1, 0.3, 0.01), range('wide', 'Largeur (m)', 1, 0.6, 1.6, 0.01), color('color', 'Bois', 0xc2a070)], (v) =>
    pallet({ tall: numberOf(v, 'tall'), wide: numberOf(v, 'wide'), color: hexOf(v, 'color') }),
  ),
  garden('tank', 'Cuve à eau', [color('color', 'Cuve', 0xe8edf0), size()], (v) => waterTank({ color: hexOf(v, 'color') })),
  garden('feeder', 'Mangeoire sur fourche', [color('color', 'Mangeoire', 0xf2f2ee)], (v) => forkFeeder({ color: hexOf(v, 'color') })),
  garden('stump', 'Souche', [size()], stump),
  garden(
    'bed',
    'Bac de potager',
    [
      range('alongX', 'Longueur (m)', 1.8, 0.5, 3, 0.05),
      range('alongZ', 'Largeur (m)', 1, 0.5, 3, 0.05),
      range('tall', 'Hauteur (m)', 0.45, 0.2, 1, 0.05),
      toggle('dark', 'Bâche grise', false),
      color('color', 'Bois', 0xc9a273),
    ],
    (v) => raisedBed({ alongX: numberOf(v, 'alongX'), alongZ: numberOf(v, 'alongZ'), tall: numberOf(v, 'tall'), dark: flagOf(v, 'dark'), color: hexOf(v, 'color') }),
  ),
  garden('trellisbed', 'Grand bac à treille', [color('color', 'Bois', 0xc9a273)], (v) => trellisBed({ color: hexOf(v, 'color') })),
  garden('rebar', 'Treillis de fers à béton', [range('long', 'Longueur (m)', 2.4, 1, 4, 0.05), range('tall', 'Hauteur (m)', 1.3, 0.6, 2, 0.05), color('color', 'Fers', 0x7a4a32)], (v) =>
    rebarTunnel({ long: numberOf(v, 'long'), tall: numberOf(v, 'tall'), color: hexOf(v, 'color') }),
  ),

  plant('fruittree', 'Arbre fruitier', [select('fruit', 'Fruit', [['cherry', 'Cerisier'], ['apple', 'Pommier']]), seed(7), size()], (v) => cherryTree(numberOf(v, 'seed'), textOf(v, 'fruit') === 'apple')),
  grown('prunus', 'Prunus', 47, prunusTree),
  grown('medlar', 'Néflier', 53, medlarTree),
  plant('peach', 'Pêcher', [range('trunk', 'Tronc (m)', 2.1, 1, 3, 0.1), seed(61), size()], (v) => peachTree(numberOf(v, 'seed'), numberOf(v, 'trunk'))),
  grown('clipped', 'Arbre taillé', 61, clippedTree),
  plant('laurel', 'Laurier en cépée', [range('height', 'Hauteur (m)', 6.9, 3, 9, 0.1), select('tint', 'Feuillage', [['dark', 'Sombre'], ['light', 'Clair']]), seed(11)], (v) =>
    laurelBush(numberOf(v, 'seed'), laurelColors(textOf(v, 'tint')), numberOf(v, 'height')),
  ),
  plant('roundlaurel', 'Laurier rond', [range('radius', 'Rayon (m)', 1.25, 0.4, 2, 0.05), range('height', 'Hauteur (m)', 4.8, 1, 6, 0.1), seed(14)], (v) =>
    roundLaurel(numberOf(v, 'seed'), numberOf(v, 'radius'), numberOf(v, 'height')),
  ),
  plant('conifer', 'Conifère', [range('height', 'Hauteur (m)', 4.3, 2, 6, 0.1), range('over', 'Départ des branches (m)', 2.2, 0.5, 3, 0.1), seed(137)], conifer),
  plant('paletree', 'Arbre à feuilles claires', [range('height', 'Hauteur (m)', 4.3, 2, 6, 0.1), seed(139)], (v) => paleTree(numberOf(v, 'seed'), numberOf(v, 'height'))),
  grown('fern', 'Fougère', 21, fern),
  grown('hydrangea', 'Hortensia', 5, hydrangea),
  grown('choisya', 'Oranger du Mexique', 91, choisya),
  grown('boxwood', 'Buis', 97, boxwood),
  plant('bush', 'Buisson', [range('height', 'Hauteur (m)', 1.2, 0.5, 2.5, 0.05), range('long', 'Longueur (m)', 1.6, 0.6, 3, 0.05), toggle('bloom', 'En fleurs', false), flowers(), seed(181)], (v) =>
    bush(numberOf(v, 'seed'), numberOf(v, 'height'), numberOf(v, 'long'), flagOf(v, 'bloom') ? hexOf(v, 'flower') : undefined),
  ),
  plant('flowers', 'Massif de fleurs', [range('radius', 'Rayon (m)', 1.3, 0.4, 2, 0.05), range('height', 'Hauteur (m)', 0.6, 0.2, 1.2, 0.05), color('color', 'Fleurs', 0xd6247f), seed(121)], (v) =>
    flowerPatch(numberOf(v, 'seed'), numberOf(v, 'radius'), numberOf(v, 'height'), hexOf(v, 'color')),
  ),
  grown('rosemary', 'Romarin', 149, rosemary),
]
