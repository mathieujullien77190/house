import type * as THREE from 'three'
import { ceilingBulb, coneShadePendant, domePendant, juteSconce, underLamp, wickerBallLamp, wickerCeilingLamp } from '../../builders/lamps'
import { boxNightstand, chestWithTv, plainBed, roundNightstand, slattedBed, standingMirror, writingDesk } from '../../builders/bedroom'
import { potteryShelf, teaShelf } from '../../builders/decor'
import { barePendant, bedsidePendant, bellPendant, glassPendant, petalLamp, raffiaPendant, redDeskLamp } from '../../builders/lamps'
import { roundTable, sideboard, trestleDesk } from '../../builders/living'
import { bedroomMaterials, decorMaterials } from '../../builders/materials'
import { color, entry, flagOf, hexOf, numberOf, range, seed, select, still, textOf, toggle } from './params'
import { PICTURES, picture } from './pictures'
import type { Entry } from './types'

const kitchen = entry('Cuisine')
const living = entry('Salon')
const bedroom = entry('Chambres')
const light = entry('Luminaires')

const BEDS: Record<string, { label: string; color: number; build: (color: number) => THREE.Group }> = {
  slatted: { label: 'Tête ajourée (chambre d’invité)', color: 0x6b2434, build: (tint) => slattedBed(bedroomMaterials(), { color: tint }) },
  plain: { label: 'Tête pleine (chambre de Matou)', color: 0x7d9478, build: (tint) => plainBed(bedroomMaterials(), { color: tint }) },
}

const PENDANTS: Record<string, { label: string; build: () => THREE.Group }> = {
  glass: { label: 'Verre (coin repas)', build: () => glassPendant() },
  bare: { label: 'Ampoule nue (bar)', build: () => barePendant() },
  bell: { label: 'Cloche (chambre de Matou)', build: () => bellPendant() },
  raffia: { label: 'Raphia (chambre d’invité)', build: () => raffiaPendant() },
  bedside: { label: 'Noire de chevet', build: () => bedsidePendant() },
}

const optionsOf = (choices: Record<string, { label: string }>): [string, string][] => Object.entries(choices).map(([key, { label }]) => [key, label])

export const SHELVES: Entry[] = [kitchen('teashelf', 'Étagère au thé', [seed(19)], (v) => teaShelf(decorMaterials(), { seed: numberOf(v, 'seed') })), kitchen('potteryshelf', 'Étagère aux grès', [], () => potteryShelf())]

export const LIVING: Entry[] = [
  living('roundtable', 'Table ronde', [], () => roundTable()),
  living('sideboard', 'Buffet', [range('width', 'Largeur (m)', 1.4, 0.8, 2.4, 0.05), range('depth', 'Profondeur (m)', 0.4, 0.3, 0.7, 0.01), range('height', 'Hauteur (m)', 0.9, 0.6, 1.2, 0.01)], (v) =>
    sideboard(decorMaterials(), { width: numberOf(v, 'width'), depth: numberOf(v, 'depth'), height: numberOf(v, 'height') }),
  ),
  living('trestledesk', 'Bureau sur tréteaux', [], () => trestleDesk()),
]

export const BEDROOMS: Entry[] = [
  {
    id: 'bed-double',
    name: 'Lit double',
    category: 'Chambres',
    params: (values) => {
      const bed = BEDS[values.style as string] ?? BEDS.slatted
      return [select('style', 'Modèle', optionsOf(BEDS)), color('color', 'Couette', bed.color)]
    },
    build: (v) => still(BEDS[textOf(v, 'style')].build(hexOf(v, 'color'))),
  },
  bedroom('nightstand', 'Table de chevet', [select('style', 'Modèle', [['round', 'Ronde'], ['box', 'Carrée avec lampe']])], (v) => (textOf(v, 'style') === 'round' ? roundNightstand() : boxNightstand())),
  bedroom('chest', 'Commode et télé', [], () => chestWithTv()),
  bedroom('mirror', 'Miroir sur pied', [], () => standingMirror()),
  bedroom('writingdesk', 'Bureau avec chaise et lampe', [], () => writingDesk()),
]

/** Un luminaire sans réglage. */
const hung = (id: string, name: string, build: () => THREE.Object3D): Entry => ({ id, name, category: 'Luminaires', params: () => [], build: () => ({ object: build() }) })

export const LAMPS: Entry[] = [
  hung('dome', 'Suspension demi-globe (cuisine)', domePendant),
  hung('wickerceiling', 'Plafonnier en osier (couloir)', wickerCeilingLamp),
  hung('coneshade', 'Suspension de l’entrée', coneShadePendant),
  hung('ceilingbulb', 'Ampoule au plafond', ceilingBulb),
  hung('jutesconce', 'Applique à cage de jute (sas)', juteSconce),
  hung('underlamp', 'Applique sous l’escalier', underLamp),
  { id: 'wickerball', name: 'Boule d’osier (perruches)', category: 'Luminaires', params: () => [], build: () => ({ object: wickerBallLamp() }) },
  light('petal', 'Plafonnier à pétales', [toggle('wire', 'En fils d’acier', false), range('petals', 'Pétales', 8, 3, 12, 1), range('scale', 'Échelle de la fleur', 0.65, 0.4, 1, 0.05)], (v) =>
    petalLamp(decorMaterials(), flagOf(v, 'wire'), undefined, numberOf(v, 'scale'), numberOf(v, 'petals')),
  ),
  light('pendant', 'Suspension', [select('style', 'Modèle', optionsOf(PENDANTS))], (v) => PENDANTS[textOf(v, 'style')].build()),
  light('desklamp', 'Lampe de bureau rouge', [], () => redDeskLamp()),
]

export const PICTURE_ENTRIES: Entry[] = [
  {
    id: 'picture',
    name: 'Tableaux et cadres',
    category: 'Décoration',
    params: (values) => {
      const key = (values.image as string) in PICTURES ? (values.image as string) : 'city'
      const choice = select(
        'image',
        'Tableau',
        Object.entries(PICTURES).map(([id, { name }]) => [id, name]),
      )
      const { frame } = PICTURES[key]
      return frame === undefined ? [choice] : [choice, color('color', 'Cadre', frame)]
    },
    build: (v) => still(picture(textOf(v, 'image'), v.color === undefined ? undefined : hexOf(v, 'color'))),
  },
]
