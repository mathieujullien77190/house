import * as THREE from 'three'
import { buildAnimated, clipNames } from '../../builders/birds/model'
import { SPECIES } from '../../builders/birds/species'
import type { AnimatedKind, ClipName, Posture } from '../../builders/birds/types'
import { bakeClips, poseAt } from '../scene/birdClips'
import { select, textOf } from './params'
import type { Built, Entry, Param } from './types'

const BIRDS: AnimatedKind[] = ['sparrow', 'greatTit', 'crestedTit', 'goldfinch', 'pigeon']

const CLIP_NAMES: Record<ClipName, string> = {
  idle: 'Au repos',
  lean: 'Penché',
  peck: 'Picore',
  sing: 'Chante',
  walk: 'Marche',
  takeoff: 'Décolle',
  fly: 'Vole',
  glide: 'Plane',
  land: 'Se pose',
  turn: 'Se retourne',
}

const clipParam = (kind: AnimatedKind): Param =>
  select(
    'clip',
    'Animation',
    clipNames(kind).map((clip) => [clip, CLIP_NAMES[clip]]),
    'idle',
  )

/** Un animal animé à sa taille réelle, qui joue l'animation choisie. */
const animal = (kind: AnimatedKind, clip: ClipName, posture?: Posture): Built => {
  const model = buildAnimated(kind)
  const object = new THREE.Group()
  object.add(model.bird)
  object.scale.setScalar(SPECIES[kind].length / model.length)
  const play = (time: number): void => model.apply(poseAt(kind, clip, time, posture))
  play(0)
  return { object, play, clips: () => bakeClips(kind, model, posture) }
}

export const ANIMALS: Entry[] = [
  {
    id: 'bird',
    name: 'Oiseau du jardin',
    category: 'Animaux',
    params: (values) => {
      const kind = BIRDS.find((bird) => bird === values.species) ?? BIRDS[0]
      return [
        select(
          'species',
          'Espèce',
          BIRDS.map((bird) => [bird, SPECIES[bird].name]),
        ),
        clipParam(kind),
      ]
    },
    build: (values) => animal(textOf(values, 'species') as AnimatedKind, textOf(values, 'clip') as ClipName),
  },
  {
    id: 'fox',
    name: 'Renard',
    category: 'Animaux',
    params: () => [clipParam('fox'), select('posture', 'Posture', [['none', 'Debout'], ['sit', 'Assis'], ['lie', 'Couché']])],
    build: (values) => {
      const posture = textOf(values, 'posture')
      return animal('fox', textOf(values, 'clip') as ClipName, posture === 'none' ? undefined : (posture as Posture))
    },
  },
]
