import * as THREE from 'three'
import { clipLength, clipNames, type AnimatedModel } from '../../builders/birds/model'
import type { AnimatedKind, AnimatedPose, ClipName, Posture } from '../../builders/birds/types'

/** Le nombre d'images par seconde des animations exportées. */
const FPS = 24

/** La pose d'un animal à l'instant `time` d'une animation (en boucle), dans la posture voulue. */
export const poseAt = (kind: AnimatedKind, clip: ClipName, time: number, posture?: Posture): AnimatedPose => {
  const frame = { clip, t: time % clipLength(kind, clip) }
  return { from: frame, to: frame, mix: 1, rest: 0, posture: posture && { kind: posture, share: 1 } }
}

const partsOf = <T extends THREE.Object3D>(root: THREE.Object3D, is: (object: THREE.Object3D) => boolean): T[] => {
  const found: T[] = []
  root.traverse((object) => {
    if (is(object)) found.push(object as T)
  })
  return found
}

/**
 * Les animations d'un animal en `AnimationClip`, pour le fichier .glb : les os sont relevés image par image. Les maillages montrés ou cachés selon l'image (les ailes
 * ouvertes ou fermées) ne s'animent pas en glTF : chacun reçoit sa copie du squelette sous un « interrupteur » dont l'échelle passe de 0 à 1. L'animal est donc
 * modifié : à n'appeler que sur un exemplaire à exporter.
 */
export const bakeClips = (kind: AnimatedKind, model: AnimatedModel, posture?: Posture): THREE.AnimationClip[] => {
  const skins = partsOf<THREE.SkinnedMesh>(model.bird, (object) => (object as THREE.SkinnedMesh).isSkinnedMesh)
  const bones = partsOf<THREE.Bone>(model.bird, (object) => (object as THREE.Bone).isBone)
  const names = clipNames(kind)
  const takes = names.map((clip) => {
    const length = clipLength(kind, clip)
    const frames = Math.max(2, Math.ceil(length * FPS) + 1)
    const times = Array.from({ length: frames }, (_, index) => (index / (frames - 1)) * length)
    const moves = bones.map(() => ({ position: [] as number[], quaternion: [] as number[], scale: [] as number[] }))
    const shown = skins.map(() => [] as boolean[])
    for (const time of times) {
      model.apply(poseAt(kind, clip, time, posture))
      bones.forEach((bone, index) => {
        moves[index].position.push(...bone.position.toArray())
        moves[index].quaternion.push(...bone.quaternion.toArray())
        moves[index].scale.push(...bone.scale.toArray())
      })
      skins.forEach((mesh, index) => shown[index].push(mesh.visible))
    }
    return { clip, length, times, moves, shown }
  })
  model.apply(poseAt(kind, 'idle', 0, posture))

  // Un interrupteur par maillage montré à certaines images seulement.
  const switches = skins.flatMap((mesh, index) => {
    const seen = takes.flatMap((take) => take.shown[index])
    if (!seen.includes(true) || !seen.includes(false)) return []
    const holder = new THREE.Group()
    holder.name = `visible-${mesh.name}`
    const copies = bones.map((bone) => {
      const copy = new THREE.Bone()
      copy.name = `${bone.name}-${mesh.name}`
      copy.position.copy(bone.position)
      copy.quaternion.copy(bone.quaternion)
      copy.scale.copy(bone.scale)
      return copy
    })
    bones.forEach((bone, at) => {
      const parent = bones.indexOf(bone.parent as THREE.Bone)
      ;(parent < 0 ? holder : copies[parent]).add(copies[at])
    })
    const inverses = mesh.skeleton.boneInverses
    mesh.parent!.add(holder)
    holder.add(mesh)
    mesh.bind(new THREE.Skeleton(copies, inverses), new THREE.Matrix4())
    holder.scale.setScalar(mesh.visible ? 1 : 0)
    mesh.visible = true
    return [{ index, holder, copies }]
  })

  return takes.map(({ clip, length, times, moves, shown }) => {
    const tracks: THREE.KeyframeTrack[] = []
    const follow = (targets: THREE.Bone[]): void => {
      targets.forEach((bone, at) => {
        tracks.push(
          new THREE.VectorKeyframeTrack(`${bone.uuid}.position`, times, moves[at].position),
          new THREE.QuaternionKeyframeTrack(`${bone.uuid}.quaternion`, times, moves[at].quaternion),
          new THREE.VectorKeyframeTrack(`${bone.uuid}.scale`, times, moves[at].scale),
        )
      })
    }
    follow(bones)
    for (const { index, holder, copies } of switches) {
      follow(copies)
      const values = shown[index].flatMap((on) => (on ? [1, 1, 1] : [0, 0, 0]))
      tracks.push(new THREE.VectorKeyframeTrack(`${holder.uuid}.scale`, times, values, THREE.InterpolateDiscrete))
    }
    return new THREE.AnimationClip(clip, length, tracks)
  })
}
