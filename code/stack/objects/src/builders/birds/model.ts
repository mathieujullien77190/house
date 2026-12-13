import * as THREE from 'three'
import { DATA } from './data'
import type { AnimatedKind, AnimatedPose, BirdData, ClipName, Frame, MeshData, Posture } from './types'

/** Les clips qui ne tournent pas en boucle. */
const ONCE: ClipName[] = ['takeoff', 'land']
/** Les maillages jamais montrés : les plumes de vol du pigeon (`feathers_mesh`, un flou de plumes qui clignote au décollage, en vol et à l'atterrissage), retirées à la demande. */
const HIDDEN: Partial<Record<AnimatedKind, string[]>> = { pigeon: ['feathers_mesh'] }
/** Au repos : la tête rentrée (radians) et le corps posé plus bas sur ses pattes, qui ne bougent pas (part de la longueur). */
const REST = { head: 0.28, sink: 0.07 }
/** Les sommets des pieds : à moins de cette hauteur (unités du modèle). */
const SOLE = 0.012
/**
 * Les postures du renard, que ses animations n'ont pas : pour chaque os, la bascule (radians autour de l'axe gauche-droite, dans le repère de l'animal ; positif :
 * le devant descend, une patte qui pend part vers l'arrière), et la descente du bassin (part de la longueur). Assis : l'arrière-train à terre, les pattes avant
 * droites. Couché : le ventre au sol, les pattes avant allongées devant.
 */
const POSTURES: Record<Posture, { drop: number; bones: Record<string, number> }> = {
  sit: {
    drop: 0.13,
    bones: {
      pelvis_joint: -0.63,
      leg_FR_joint_1: 0.19, leg_FL_joint_1: 0.19,
      leg_FR_joint_2: 0.42, leg_FL_joint_2: 0.42,
      leg_RR_joint_1: 0.5, leg_RL_joint_1: 0.5,
      leg_RR_joint_2: -1.42, leg_RL_joint_2: -1.42,
      neck_joint_1: -0.35,
      tail1_joint: 0.67, tail2_joint: 0.38,
    },
  },
  lie: {
    drop: 0.14,
    bones: {
      leg_FR_joint_1: -0.9, leg_FL_joint_1: -0.9,
      leg_FR_joint_2: -0.8, leg_FL_joint_2: -0.8,
      leg_RR_joint_1: 0.13, leg_RL_joint_1: 0.13,
      leg_RR_joint_2: -1.75, leg_RL_joint_2: -1.75,
      neck_joint_1: -0.39,
      tail1_joint: 0.18, tail2_joint: -0.12,
    },
  },
}
/** Les composantes d'un os : position (3), quaternion (4), échelle (3). */
const STRIDE = 10

const bytes = (text: string): ArrayBuffer => Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer
const decoded = (text: string, scale: number): Float32Array => Float32Array.from(new Int16Array(bytes(text)), (v) => v / scale)

const geometryOf = (mesh: MeshData): THREE.BufferGeometry => {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(decoded(mesh.position, 10000), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(new Int8Array(bytes(mesh.normal)), (v) => v / 127), 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(decoded(mesh.uv, 16384), 2))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(new Uint8Array(bytes(mesh.skinIndex))), 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(Float32Array.from(new Uint8Array(bytes(mesh.skinWeight)), (v) => v / 255), 4))
  geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(bytes(mesh.index)), 1))
  geometry.computeBoundingBox()
  return geometry
}

const materialOf = ({ width, height, data }: BirdData['textures'][string]): THREE.MeshStandardMaterial => {
  // Une palette d'aplats de couleur : pas de lissage.
  const map = new THREE.DataTexture(new Uint8Array(bytes(data)), width, height)
  map.colorSpace = THREE.SRGBColorSpace
  map.magFilter = THREE.NearestFilter
  map.minFilter = THREE.NearestFilter
  map.needsUpdate = true
  return new THREE.MeshStandardMaterial({ map, roughness: 0.8, side: THREE.DoubleSide })
}

const materials = new Map<string, THREE.MeshStandardMaterial>()
const geometries = new Map<AnimatedKind, { name: string; geometry: THREE.BufferGeometry }[]>()
const clips = new Map<string, ReturnType<typeof clipData>>()

const clipData = (name: string) => {
  const { length, tracks, visible } = DATA.clips[name]
  return {
    length,
    visible,
    tracks: tracks.map(({ bone, from, data }) => {
      const size = from === 3 ? 4 : 3
      const values = decoded(data, from === 3 ? 32767 : 10000)
      return { bone, from, size, values, frames: values.length / size }
    }),
  }
}
/** Une animation, décodée une seule fois. */
const clipOf = (name: string) => {
  let clip = clips.get(name)
  if (!clip) clips.set(name, (clip = clipData(name)))
  return clip
}
const nameOf = (kind: AnimatedKind, clip: ClipName): string => DATA.birds[kind].clips[clip] as string

/** La durée d'une animation d'un oiseau (s) ; il doit l'avoir. */
export const clipLength = (kind: AnimatedKind, clip: ClipName): number => DATA.clips[nameOf(kind, clip)].length

/** Les animations qu'a un animal, par leur rôle. */
export const clipNames = (kind: AnimatedKind): ClipName[] => Object.keys(DATA.birds[kind].clips) as ClipName[]

/** Le milieu des pieds (d'avant en arrière) d'un maillage de corps : la place où l'oiseau serre un câble. */
const feetOf = (geometry: THREE.BufferGeometry): number => {
  const position = geometry.getAttribute('position')
  const feet = new THREE.Box3()
  const point = new THREE.Vector3()
  for (let i = 0; i < position.count; i += 1) if (position.getY(i) < SOLE) feet.expandByPoint(point.fromBufferAttribute(position, i))
  return (feet.min.z + feet.max.z) / 2
}

/** Penché à fond pour picorer : la bascule (rad) du dos et de la tête, en plus de l'animation. */
const STOOP = { spine: 0.6, head: 0.3 }
/** Le coup de bec de côté à fond : la rotation (rad) du dos et de la tête autour de la verticale. */
const ASIDE = { spine: 0.3, head: 0.35 }

/** Un oiseau et ses articulations : son groupe (unités du modèle, il regarde vers +z, les pieds à y = 0), la longueur de son corps au repos (bec à queue, unités du modèle) et `apply` qui le met dans une pose. */
export interface AnimatedModel {
  bird: THREE.Group
  length: number
  apply: (pose: AnimatedPose) => void
}

export const buildAnimated = (kind: AnimatedKind): AnimatedModel => {
  const data = DATA.birds[kind]
  let material = materials.get(data.palette)
  if (!material) materials.set(data.palette, (material = materialOf(DATA.textures[data.palette])))
  let meshes = geometries.get(kind)
  if (!meshes) geometries.set(kind, (meshes = data.meshes.map((mesh) => ({ name: mesh.name, geometry: geometryOf(mesh) }))))
  const { geometry: trunk } = meshes.find((mesh) => mesh.name === 'body')!
  const body = trunk.boundingBox!
  const length = body.max.z - body.min.z
  const feet = feetOf(trunk)

  const bird = new THREE.Group()
  const inner = new THREE.Group()
  bird.add(inner)
  const rest = Float32Array.from(data.bones.flatMap((bone) => bone.rest))
  const bones = data.bones.map(({ name }) => Object.assign(new THREE.Bone(), { name }))
  data.bones.forEach(({ parent }, index) => (parent < 0 ? inner : bones[parent]).add(bones[index]))
  const write = (values: Float32Array): void => {
    bones.forEach((bone, index) => {
      bone.position.fromArray(values, index * STRIDE)
      bone.quaternion.fromArray(values, index * STRIDE + 3).normalize()
      bone.scale.fromArray(values, index * STRIDE + 7)
    })
  }
  write(rest)
  bird.updateMatrixWorld(true)
  const skeleton = new THREE.Skeleton(bones)
  const skins = meshes.map(({ name, geometry }) => {
    const mesh = new THREE.SkinnedMesh(geometry, material)
    mesh.name = name
    // (Ses sommets bougent avec ses os : sa boîte de départ ne vaut plus pour le tri hors champ.)
    mesh.frustumCulled = false
    inner.add(mesh)
    mesh.bind(skeleton, new THREE.Matrix4())
    return mesh
  })
  const boneIndex = new Map(data.bones.map((bone, index) => [bone.name, index]))
  const joint = (name: string): THREE.Bone | undefined => bones[boneIndex.get(name) ?? -1]
  const first = new Float32Array(rest.length)
  const second = new Float32Array(rest.length)
  const turn = new THREE.Quaternion()
  const side = new THREE.Vector3(1, 0, 0)
  const upright = new THREE.Vector3(0, 1, 0)
  const head = joint('head_joint')!
  // (Le renard n'a pas ce dos-là : son repos est dans ses animations.)
  const spine = joint('spine_joint')
  // Les pieds sous l'origine de l'oiseau : posé en travers d'un câble, il le tient.
  inner.position.z = -feet

  // L'image (à virgule) d'une animation à l'instant `t` : les deux images voisines et la part de la seconde.
  const place = ({ clip, t }: Frame, frames: number): [number, number, number] => {
    const { length: long } = clipOf(nameOf(kind, clip))
    const phase = ONCE.includes(clip) ? Math.min(1, t / long) : (((t / long) % 1) + 1) % 1
    const x = phase * (frames - 1)
    const low = Math.min(frames - 1, Math.floor(x))
    return [low, Math.min(frames - 1, low + 1), x - low]
  }
  const sample = (frame: Frame, into: Float32Array): void => {
    into.set(rest)
    for (const { bone, from, size, values, frames } of clipOf(nameOf(kind, frame.clip)).tracks) {
      const at = boneIndex.get(bone)! * STRIDE + from
      const [low, high, k] = place(frame, frames)
      if (size === 4) THREE.Quaternion.slerpFlat(into as unknown as number[], at, values as unknown as number[], low * 4, values as unknown as number[], high * 4, k)
      else for (let i = 0; i < 3; i += 1) into[at + i] = THREE.MathUtils.lerp(values[low * 3 + i], values[high * 3 + i], k)
    }
  }

  const above = new THREE.Quaternion()
  // Bascule un os autour d'un axe de l'animal (gauche-droite ; `upright` : la verticale), quel que soit le repère de son parent.
  const tip = (bone: THREE.Object3D, angle: number, axis = side): void => {
    above.identity()
    for (let parent = bone.parent; parent && parent !== inner; parent = parent.parent) above.premultiply(parent.quaternion)
    turn.setFromAxisAngle(axis, angle)
    bone.quaternion.premultiply(above).premultiply(turn).premultiply(above.invert())
  }
  // Penché pour picorer : le dos et la tête basculent en avant, les pattes restent.
  const bend = (share: number): void => {
    if (spine) tip(spine, STOOP.spine * share)
    tip(head, STOOP.head * share)
  }
  const settle = ({ kind: posture, share }: NonNullable<AnimatedPose['posture']>): void => {
    const { drop, bones: turns } = POSTURES[posture]
    // (Des os les plus proches de la racine aux plus lointains : chacun tient compte de ses parents déjà basculés.)
    for (const bone of bones) if (turns[bone.name]) tip(bone, turns[bone.name] * share)
    const pelvis = joint('pelvis_joint')!
    pelvis.position.y -= drop * length * share
  }

  const apply = ({ from, to, mix, rest: settled, posture, stoop = 0, aside = 0, pitch = 0 }: AnimatedPose): void => {
    sample(to, second)
    if (mix < 1) {
      sample(from, first)
      for (let at = 0; at < second.length; at += STRIDE) {
        for (const i of [0, 1, 2, 7, 8, 9]) second[at + i] = THREE.MathUtils.lerp(first[at + i], second[at + i], mix)
        THREE.Quaternion.slerpFlat(second as unknown as number[], at + 3, first as unknown as number[], at + 3, second.slice(at + 3, at + 7) as unknown as number[], 0, mix)
      }
    }
    write(second)
    head.quaternion.premultiply(turn.setFromAxisAngle(side, REST.head * settled))
    // (Le dos, la tête, les ailes et la queue descendent ; le bassin et les pattes restent : les pieds ne quittent pas le perchoir.)
    if (spine) spine.position.y -= REST.sink * length * settled
    if (posture) settle(posture)
    if (stoop > 0) bend(stoop)
    // En vol, le dos (et avec lui la tête, les ailes et la queue) suit la pente.
    if (pitch !== 0 && spine) tip(spine, pitch)
    if (aside !== 0) {
      if (spine) tip(spine, ASIDE.spine * aside, upright)
      tip(head, ASIDE.head * aside, upright)
    }
    // Les ailes ouvertes ou fermées : celles de l'animation qui domine ; sans courbe (le renard), seul le corps se voit.
    const shown = mix < 0.5 ? from : to
    const { visible } = clipOf(nameOf(kind, shown.clip))
    for (const mesh of skins) {
      const frames = visible[mesh.name]
      if (HIDDEN[kind]?.includes(mesh.name)) mesh.visible = false
      else mesh.visible = frames === undefined ? mesh.name === 'body' : frames[place(shown, frames.length)[0]] === '1'
    }
  }
  apply({ from: { clip: 'idle', t: 0 }, to: { clip: 'idle', t: 0 }, mix: 1, rest: 0 })
  // La marque de la bibliothèque (`tag.ts`) : la vue 3D peut cacher les animaux avec les autres objets.
  bird.traverse((child) => (child.userData.lib = true))
  return { bird, length, apply }
}
