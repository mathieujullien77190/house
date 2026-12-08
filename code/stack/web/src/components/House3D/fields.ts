import * as THREE from 'three'
import { APPLE_BACK_CAMERA, APPLE_CAMERA, CAMERA_FIELD, CAMERA_FIELDS, CAMERA_FIELD_ARC, CAMERA_FIELD_COLOR, CAMERA_FIELD_RANGE, CAMERA_FIELD_NONE, CAMERA_FIELD_TOP, GARDEN_CAMERA, GATE_CAMERA, MAST_CAMERA, OUTER_WALL, SAS } from './constants'
import { UNITS_PER_METER } from '@/components/Lights/constants'
import { GATE_DROP, GRASS, HEDGE, LOT, PATCH_BUSH } from './garden/constants'
import { backCherryPlace } from './garden/garden'
import { SITE } from './garden/layout'
import { gardenX, gardenZ } from './garden/plan'
import { tankCorner } from './garden/potager'

/**
 * Les limites propres à une caméra, en plus de `fieldLimits` : ce qu'un obstacle lui cache (la maison, les cuves, un buisson). `at` et `forward` : sa place et
 * sa visée dans la scène.
 */
export const ownLimits = (camera: string, at: THREE.Vector3, forward: THREE.Vector3): THREE.Plane[] => {
  // Un plan à x ou z constant, le côté gardé donné par la normale.
  const wall = (normal: [number, number, number], x: number, z: number): THREE.Plane => new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...normal), new THREE.Vector3(x, 0, z))
  // Le plan vertical qui passe par la caméra et par ce point (le bord d'un obstacle) : on garde le côté où elle regarde.
  const edge = (x: number, z: number): THREE.Plane => {
    const normal = new THREE.Vector3(z - at.z, 0, at.x - x).normalize()
    if (normal.dot(forward) < 0) normal.negate()
    return new THREE.Plane().setFromNormalAndCoplanarPoint(normal, at)
  }
  // Le portail : sur sa droite (au nord), devant les cuves à eau (leur face côté portail).
  if (camera === GATE_CAMERA) return [wall([-1, 0, 0], tankCorner()[0] - 1.1, 0)]
  // Le salon de jardin : sur sa gauche (au sud), la façade nord de la maison ; devant lui (à l'ouest), il s'arrête au cerisier du fond.
  if (camera === GARDEN_CAMERA) return [wall([1, 0, 0], SITE.house[1], 0), wall([0, 0, 1], 0, backCherryPlace().z)]
  // Le pommier (au sud de la maison) : sur sa gauche, la façade sud.
  if (camera === APPLE_CAMERA) return [wall([-1, 0, 0], SITE.house[0], 0)]
  // Le pommier inversé : sur sa droite, le « Gros buisson 1 ».
  if (camera === APPLE_BACK_CAMERA) return [edge(gardenX(PATCH_BUSH.planY), gardenZ(PATCH_BUSH.planX))]
  // Le toit de la volière (sur le mât du sas) : sur sa gauche, le coin nord-est du sas lui cache le reste ; en profondeur (au nord), il s'arrête au bout de la cage.
  if (camera === MAST_CAMERA) return [edge(SAS.north + OUTER_WALL, SAS.east + OUTER_WALL), wall([-1, 0, 0], SITE.cageX2, 0)]
  return []
}

/**
 * Ce qui borne le champ des caméras, en plans (le côté gardé est celui de la normale), dans le repère de la scène : le sol du jardin, le haut de la maison, et le
 * côté intérieur des haies (au nord, à l'ouest, à l'est, et l'arc côté rue, approché par des cordes). Le terrain est convexe : des plans suffisent.
 */
export const fieldLimits = (pastEastHedge = false, floor = GRASS): THREE.Plane[] => {
  const plane = (normal: [number, number, number], x: number, y: number, z: number): THREE.Plane => new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(...normal), new THREE.Vector3(x, y, z))
  const limits = [
    plane([0, 1, 0], 0, floor, 0),
    plane([0, -1, 0], 0, CAMERA_FIELD_TOP, 0),
    plane([-1, 0, 0], gardenX(HEDGE.north) - HEDGE.thickness / 2, 0, 0),
    plane([0, 0, 1], 0, 0, gardenZ(HEDGE.west) + HEDGE.thickness / 2),
    // À l'est : le côté intérieur de la haie, ou la limite de propriété elle-même (`pastEastHedge` : une caméra qui voit par-dessus la haie).
    plane([0, 0, -1], 0, 0, pastEastHedge ? gardenZ(LOT.east) : gardenZ(HEDGE.east) - HEDGE.eastThickness / 2),
  ]
  // L'arc (un quart de cercle autour du coin nord-est du terrain, de l'ouest au sud) : le bord intérieur de la haie, en cordes.
  const radius = HEDGE.radius - (HEDGE.thickness / 2) * UNITS_PER_METER
  const at = (turn: number): THREE.Vector3 => new THREE.Vector3(gardenX(LOT.centerY + radius * Math.sin(turn)), 0, gardenZ(LOT.centerX + radius * Math.cos(turn)))
  for (let step = 0; step < CAMERA_FIELD_ARC; step += 1) {
    const [from, to] = [at(Math.PI - (step / CAMERA_FIELD_ARC) * (Math.PI / 2)), at(Math.PI - ((step + 1) / CAMERA_FIELD_ARC) * (Math.PI / 2))]
    // Les cordes sont parcourues de l'ouest au sud : cette normale regarde vers le dedans du terrain.
    const normal = new THREE.Vector3(to.z - from.z, 0, from.x - to.x).normalize()
    limits.push(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, from))
  }
  return limits
}

/** Une face : ses sommets, dans l'ordre du tour. */
export type Face = THREE.Vector3[]

/**
 * La pyramide de vue d'une caméra, fermée (quatre côtés et le fond), dans son repère (l'objectif regarde vers +z, sa droite est vers -x) : la pointe à
 * l'objectif, le fond à `range` mètres, ouverte de `horizontal` × `vertical` degrés, moins `trimRight` degrés du côté droit et `trimLeft` du côté gauche.
 */
export const fieldFaces = (horizontal: number, vertical: number, range: number, trimRight = 0, trimLeft = 0): Face[] => {
  const x = Math.tan(THREE.MathUtils.degToRad(horizontal / 2 - trimLeft)) * range
  const right = Math.tan(THREE.MathUtils.degToRad(horizontal / 2 - trimRight)) * range
  const y = Math.tan(THREE.MathUtils.degToRad(vertical / 2)) * range
  const tip = new THREE.Vector3()
  const corners = [new THREE.Vector3(-right, y, range), new THREE.Vector3(x, y, range), new THREE.Vector3(x, -y, range), new THREE.Vector3(-right, -y, range)]
  return [...corners.map((corner, index) => [tip, corner, corners[(index + 1) % 4]]), corners]
}

/**
 * Coupe un volume convexe (ses faces) par un plan : garde le côté de la normale, et ferme la coupe par une face neuve (son tour est le trait de la
 * troncature). Rien ne reste : aucune face.
 */
export const cutFaces = (faces: Face[], plane: THREE.Plane): Face[] => {
  const kept: Face[] = []
  const cut: THREE.Vector3[] = []
  for (const face of faces) {
    const next: Face = []
    face.forEach((from, index) => {
      const to = face[(index + 1) % face.length]
      const [before, after] = [plane.distanceToPoint(from), plane.distanceToPoint(to)]
      if (before >= 0) next.push(from)
      if (before >= 0 !== after >= 0) {
        const point = from.clone().lerp(to, before / (before - after))
        next.push(point)
        if (!cut.some((other) => other.distanceToSquared(point) < 1e-8)) cut.push(point)
      }
    })
    if (next.length >= 3) kept.push(next)
  }
  if (cut.length >= 3) {
    // Les points de la coupe, rangés en tournant autour de leur milieu, dans le plan.
    const middle = cut.reduce((sum, point) => sum.add(point), new THREE.Vector3()).divideScalar(cut.length)
    const u = cut[0].clone().sub(middle).normalize()
    const v = plane.normal.clone().cross(u)
    const turn = (point: THREE.Vector3): number => Math.atan2(point.clone().sub(middle).dot(v), point.clone().sub(middle).dot(u))
    kept.push([...cut].sort((first, second) => turn(first) - turn(second)))
  }
  return kept
}

/** Les faces en triangles (un éventail par face), pour le remplissage. */
export const facesGeometry = (faces: Face[]): THREE.BufferGeometry => {
  const positions: number[] = []
  for (const face of faces) for (let index = 1; index < face.length - 1; index += 1) for (const point of [face[0], face[index], face[index + 1]]) positions.push(point.x, point.y, point.z)
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
}

/** Le tour de chaque face en segments (une arête commune à deux faces n'est tracée qu'une fois) : les arêtes du champ et les traits de ses troncatures. */
export const facesOutline = (faces: Face[]): THREE.BufferGeometry => {
  const positions: number[] = []
  const drawn = new Set<string>()
  const key = (point: THREE.Vector3): string => [point.x, point.y, point.z].map((value) => value.toFixed(3)).join()
  for (const face of faces)
    face.forEach((from, index) => {
      const to = face[(index + 1) % face.length]
      const name = [key(from), key(to)].sort().join('|')
      if (drawn.has(name)) return
      drawn.add(name)
      positions.push(from.x, from.y, from.z, to.x, to.y, to.z)
    })
  return new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
}

/**
 * Le champ de vision des caméras (vue Matrix) : devant chaque modèle marqué `userData.camera` (sauf `CAMERA_FIELD_NONE`), sa pyramide de vue coupée par
 * `fieldLimits` (sol, haut de la maison, intérieur des haies) et `ownLimits`, translucide, avec ses arêtes et les traits de ses troncatures.
 * Tout est calculé une seule fois, à la première demande (des coordonnées fixes, dans le repère de la scène), puis seulement montré ou caché.
 * Marqué `userData.field` : la vue Matrix ne le redessine pas, et un clic le traverse.
 */
export const createFields = (root: THREE.Object3D): ((on: boolean) => void) => {
  const fields = new THREE.Group()
  fields.visible = false
  let built = false
  const build = (): void => {
    built = true
    root.updateMatrixWorld(true)
    const shared = fieldLimits()
    // Le toit de la volière voit par-dessus la haie de l'est (à sa droite) : son champ va jusqu'à la limite de propriété.
    const past = fieldLimits(true)
    // Le portail regarde en contrebas : son sol est celui du portail, côté rue (celui du trottoir), pas la pelouse.
    const low = fieldLimits(false, -0.012 - GATE_DROP)
    const fill = new THREE.MeshBasicMaterial({ color: CAMERA_FIELD_COLOR, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false })
    const line = new THREE.LineBasicMaterial({ color: CAMERA_FIELD_COLOR, transparent: true, opacity: 0.7 })
    const cameras: THREE.Object3D[] = []
    root.traverse((object) => {
      if (object.userData.camera && !CAMERA_FIELD_NONE.includes(object.userData.camera as string)) cameras.push(object)
    })
    // (La scène est posée telle quelle : ce qui est lu dans le monde vaut dans son repère.)
    for (const camera of cameras) {
      const { horizontal, vertical, trimRight, trimLeft } = { trimRight: 0, trimLeft: 0, ...(CAMERA_FIELDS[camera.userData.camera as string] ?? CAMERA_FIELD) }
      // L'objectif est à 0,2 m de la rotule.
      const lens = camera.localToWorld(new THREE.Vector3(0, 0, 0.2))
      const own = ownLimits(camera.userData.camera as string, lens, camera.getWorldDirection(new THREE.Vector3()))
      let faces = fieldFaces(horizontal, vertical, CAMERA_FIELD_RANGE, trimRight, trimLeft).map((face) => face.map((point) => camera.localToWorld(point.clone().setZ(point.z + 0.2))))
      for (const limit of [...(camera.userData.camera === MAST_CAMERA ? past : camera.userData.camera === GATE_CAMERA ? low : shared), ...own]) faces = cutFaces(faces, limit)
      if (faces.length === 0) continue
      const field = new THREE.Mesh(facesGeometry(faces), fill)
      field.add(new THREE.LineSegments(facesOutline(faces), line))
      field.userData.field = true
      field.raycast = () => undefined
      fields.add(field)
    }
    root.add(fields)
  }
  return (on) => {
    if (on && !built) build()
    fields.visible = on
  }
}
