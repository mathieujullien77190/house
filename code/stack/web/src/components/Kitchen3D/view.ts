import type * as THREE from 'three'

const fix = (value: number, digits = 2): string => value.toFixed(digits)

/**
 * Les paramètres de la vue, en texte : de quoi décrire un point de vue précis (position de la caméra, cible, distance, cap, inclinaison, champ, taille de l'image). Les axes sont ceux de la scène,
 * en mètres : x vers le nord, z vers l'est, y vers le haut. Le cap se compte depuis le nord, dans le sens horaire (0° nord, 90° est) ; l'inclinaison est positive quand la caméra regarde vers le bas.
 */
export const viewReadout = (camera: THREE.PerspectiveCamera, target: THREE.Vector3, size: { width: number; height: number }): string => {
  const { position } = camera
  const look = target.clone().sub(position)
  const distance = look.length()
  const heading = (((Math.atan2(look.z, look.x) * 180) / Math.PI) + 360) % 360
  const pitch = distance === 0 ? 0 : (Math.asin(-look.y / distance) * 180) / Math.PI
  return [
    `position  x ${fix(position.x)}  y ${fix(position.y)}  z ${fix(position.z)}  (m ; x nord, z est, y haut)`,
    `cible     x ${fix(target.x)}  y ${fix(target.y)}  z ${fix(target.z)}  · distance ${fix(distance)} m`,
    `cap ${fix(heading, 1)}° (0° nord, 90° est)  · inclinaison ${fix(pitch, 1)}° (vers le bas)  · champ ${fix(camera.fov, 1)}°  · image ${size.width} × ${size.height}`,
  ].join('\n')
}

const NUMBER = String.raw`(-?\d+(?:\.\d+)?)`
const triple = (label: string): RegExp => new RegExp(String.raw`${label}\s+x\s*${NUMBER}\s+y\s*${NUMBER}\s+z\s*${NUMBER}`, 'i')

/** Lit un texte de vue (celui de `viewReadout`, ou seulement ses deux lignes « position » et « cible ») : la position de la caméra et sa cible, ou null si l'une manque. */
export const parseView = (text: string): { position: [number, number, number]; target: [number, number, number]; fov: number | null } | null => {
  const read = (label: string): [number, number, number] | null => {
    const found = triple(label).exec(text)
    return found ? [Number(found[1]), Number(found[2]), Number(found[3])] : null
  }
  const position = read('position')
  const target = read('cible')
  // Le champ (en degrés) est facultatif : sans lui, celui de la vue ne change pas.
  const fov = /champ\s*(\d+(?:\.\d+)?)/i.exec(text)
  return position && target ? { position, target, fov: fov ? Number(fov[1]) : null } : null
}
