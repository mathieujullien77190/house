import type * as THREE from 'three'
import type { Built, Entry, Param, Values } from './types'

export const range = (key: string, label: string, value: number, min: number, max: number, step: number): Param => ({ kind: 'range', key, label, value, min, max, step })
export const color = (key: string, label: string, value: number): Param => ({ kind: 'color', key, label, value: `#${value.toString(16).padStart(6, '0')}` })
export const toggle = (key: string, label: string, value: boolean): Param => ({ kind: 'toggle', key, label, value })
export const select = (key: string, label: string, options: [string, string][], value = options[0][0]): Param => ({ kind: 'select', key, label, value, options: options.map(([id, text]) => ({ value: id, label: text })) })
export const seed = (value: number): Param => range('seed', 'Tirage', value, 1, 400, 1)
export const size = (): Param => range('size', 'Taille', 1, 0.4, 2, 0.05)

export const numberOf = (values: Values, key: string): number => values[key] as number
export const textOf = (values: Values, key: string): string => values[key] as string
export const flagOf = (values: Values, key: string): boolean => values[key] as boolean
export const hexOf = (values: Values, key: string): number => parseInt(textOf(values, key).slice(1), 16)

/**
 * Les valeurs d'un objet : celles choisies, complétées par celles de départ. Un choix qui n'est plus proposé (l'animation d'une autre espèce) reprend la valeur de départ.
 */
export const valuesOf = (entry: Entry, chosen: Values = {}): Values => {
  const values: Values = {}
  // Les réglages sont lus avec les valeurs déjà retenues : un choix peut changer ceux qui le suivent.
  for (const param of entry.params(chosen)) {
    const wanted = chosen[param.key]
    const offered = wanted !== undefined && (param.kind !== 'select' || param.options.some((option) => option.value === wanted))
    values[param.key] = offered ? wanted : param.value
  }
  return values
}

/** Un objet sans animation, à la taille choisie (`size`, s'il l'a). */
export const still = (object: THREE.Object3D, values: Values = {}): Built => {
  if (typeof values.size === 'number') object.scale.setScalar(values.size)
  return { object }
}

/** Une fiche : son nom, son rayon, ses réglages et sa construction. */
export const entry = (category: string) => (id: string, name: string, params: Param[], build: (values: Values) => THREE.Object3D): Entry => ({
  id,
  name,
  category,
  params: () => params,
  build: (values) => still(build(values), values),
})
