import type * as THREE from 'three'

/** La valeur d'un réglage : un nombre, une couleur ou un choix (texte), un interrupteur. */
export type Value = number | string | boolean
export type Values = Record<string, Value>

interface Base {
  key: string
  label: string
}

/** Un réglage d'un objet, et sa valeur de départ (`value` : l'objet tel qu'il est dans la maison). */
export type Param =
  | (Base & { kind: 'range'; value: number; min: number; max: number; step: number })
  | (Base & { kind: 'color'; value: string })
  | (Base & { kind: 'toggle'; value: boolean })
  | (Base & { kind: 'select'; value: string; options: { value: string; label: string }[] })

/** Un objet construit : sa forme ; s'il est animé, `play` le met à l'instant `time` (s) et `clips` rend ses animations pour l'export (sur un exemplaire neuf : l'objet est préparé pour elles). */
export interface Built {
  object: THREE.Object3D
  play?: (time: number) => void
  clips?: () => THREE.AnimationClip[]
}

export interface Entry {
  id: string
  name: string
  category: string
  /** Les réglages, d'après les valeurs choisies (les animations proposées dépendent de l'espèce). */
  params: (values: Values) => Param[]
  build: (values: Values) => Built
}
