import * as THREE from 'three'
import { LOOKS } from './looks'
import type { ModelKind, BirdModel, Leg } from './types'

/**
 * Les oiseaux du jardin (le pic épeiche), repris du banc d'essai « oiseau » (testRetro) : un corps lissé entre des sections tracées sur une image de profil
 * (en pixels de l'image, d'où `X` et `Y`), peint par projection, un bec qui s'ouvre, deux ailes sur charnière, une queue de trois plumes,
 * deux pattes aux doigts articulés. Unités du modèle : l'oiseau fait environ 4,6 de long (bec à queue), les pieds vers y = 0,1, il regarde vers −x.
 */
const css = (color: number): string => `#${color.toString(16).padStart(6, '0')}`
const X = (px: number): number => (px - 255) / 100
const Y = (py: number): number => (400 - py) / 100

/** Les sections du corps : [px, haut, bas, demi-largeur]. */
const SECTIONS = [
  [47, 66, 92, 0.08],
  [52, 52, 135, 0.26],
  [65, 36, 182, 0.42],
  [82, 28, 238, 0.62],
  [107, 22, 293, 0.74],
  [137, 25, 324, 0.81],
  [180, 42, 340, 0.83],
  [203, 72, 344, 0.82],
  [220, 120, 345, 0.81],
  [260, 160, 341, 0.75],
  [300, 188, 326, 0.6],
  [335, 216, 303, 0.38],
  [354, 244, 280, 0.12],
]
const SQUARENESS = 2.3
const NECK_X = X(130)
const NECK_Y = Y(215)
/** La hauteur des hanches, et le sol sous les doigts. */
export const HIP_Y = Y(325)
export const GROUND_Y = Y(386) - 0.045
/** Où sont les pieds, dans le repère de l'oiseau. */
export const FEET = new THREE.Vector3(X(212), GROUND_Y, 0)
/** De la hanche à la cheville. */
export const LEG = HIP_Y - Y(372)
/** Le corps penche autour des hanches. */
export const HIP = new THREE.Vector2(X(210), HIP_Y)
/** Les doigts : [vers l'avant, de côté] depuis la cheville. */
const TOES = [
  [-0.34, 0.17],
  [-0.36, -0.06],
  [-0.26, -0.24],
  [0.2, 0.03],
]
const WING_SHAPE = [
  [180, 262],
  [188, 226],
  [212, 203],
  [245, 196],
  [285, 211],
  [320, 237],
  [345, 262],
  [348, 274],
  [325, 276],
  [338, 289],
  [334, 299],
  [312, 297],
  [325, 309],
  [314, 319],
  [278, 325],
  [235, 322],
  [200, 304],
  [183, 284],
]
const FEATHER = [
  [300, 240],
  [360, 250],
  [420, 270],
  [462, 290],
  [470, 301],
  [460, 309],
  [432, 304],
  [370, 286],
  [305, 272],
]

const pow = (value: number, exponent: number): number => Math.sign(value) * Math.abs(value) ** exponent

const section = (px: number): { cy: number; ry: number; w: number } => {
  let index = 0
  while (index < SECTIONS.length - 2 && px > SECTIONS[index + 1][0]) index += 1
  const t = THREE.MathUtils.clamp((px - SECTIONS[index][0]) / (SECTIONS[index + 1][0] - SECTIONS[index][0]), 0, 1)
  const [, top, bottom, w] = SECTIONS[index].map((value, at) => value + (SECTIONS[index + 1][at] - value) * t)
  return { cy: (Y(top) + Y(bottom)) / 2, ry: (Y(top) - Y(bottom)) / 2, w }
}

/** Construit un oiseau de cette espèce. Aucun de ses maillages ne porte d'ombre (il bouge sans cesse, et l'ombre du soleil n'est refaite que sur demande). */
export const buildBird = (kind: ModelKind): BirdModel => {
  const look = LOOKS[kind]
  const material = (color: number): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
  const M = { black: material(look.tail.color), beak: material(look.beak.color), leg: material(look.leg) }
  const bird = new THREE.Group()
  // Tout sauf les pattes : il se balance à la marche.
  const body = new THREE.Group()
  bird.add(body)
  const add = (geometry: THREE.BufferGeometry, skinLook: THREE.Material, parent: THREE.Object3D = body): THREE.Mesh => {
    const mesh = new THREE.Mesh(geometry, skinLook)
    parent.add(mesh)
    return mesh
  }

  // ---------- la peinture : en pixels de l'image, projetée de côté sur le corps ----------
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 1024
  const paint = canvas.getContext('2d')
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 8
  if (paint) {
    paint.scale(2, 2)
    paint.fillStyle = css(look.base)
    paint.fillRect(0, 0, 512, 512)
    // Les taches de l'espèce (capuchon, joue, face), puis le fin trait sombre sous la face du pic.
    for (const [points, color] of look.patches) {
      paint.fillStyle = css(color)
      paint.beginPath()
      const closed = points.map(([x, y]) => new THREE.Vector2(x, y))
      for (const point of new THREE.SplineCurve([...closed, closed[0]]).getPoints(160)) paint.lineTo(point.x, point.y)
      paint.fill()
    }
    if (look.line !== null) {
      paint.strokeStyle = css(look.line)
      paint.lineWidth = 3
      paint.lineCap = 'round'
      paint.beginPath()
      paint.moveTo(40, 197)
      paint.quadraticCurveTo(90, 204, 132, 196)
      paint.stroke()
    }
  }
  // L'œil : une pupille dans son tour, redessinée quand il cligne.
  let lastEye = -1
  const setEye = (open: number): void => {
    const step = Math.round(open * 8) / 8
    if (step === lastEye || !paint) return
    lastEye = step
    const { at, rim, pupil } = look.eye
    const disc = (rx: number, ry: number, color: number): void => {
      paint.fillStyle = css(color)
      paint.beginPath()
      paint.ellipse(at[0], at[1], rx, ry, 0, 0, 2 * Math.PI)
      paint.fill()
    }
    disc(rim[0], rim[1], rim[2])
    disc(pupil[0], Math.max(2.5, pupil[1] * step), pupil[2])
    map.needsUpdate = true
  }
  setEye(1)

  // ---------- le corps : des anneaux entre les sections tracées ----------
  const RING = 48
  const rings = SECTIONS.slice(1)
    .flatMap((next, index) => [0, 1, 2, 3].map((k) => SECTIONS[index][0] + ((next[0] - SECTIONS[index][0]) * k) / 4))
    .concat(SECTIONS[SECTIONS.length - 1][0])
  const positions: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const push = (x: number, y: number, z: number): void => {
    positions.push(x, y, z)
    uvs.push((x * 100 + 255) / 512, 1 - (400 - y * 100) / 512)
  }
  for (const px of rings) {
    const { cy, ry, w } = section(px)
    for (let k = 0; k < RING; k += 1) {
      const angle = (2 * Math.PI * k) / RING
      push(X(px), cy + ry * pow(Math.sin(angle), 2 / SQUARENESS), w * pow(Math.cos(angle), 2 / SQUARENESS))
    }
  }
  for (let ring = 0; ring < rings.length - 1; ring += 1) {
    for (let k = 0; k < RING; k += 1) {
      const a = ring * RING + k
      const b = ring * RING + ((k + 1) % RING)
      indices.push(a, a + RING, b, b, a + RING, b + RING)
    }
  }
  // Les deux bouts.
  for (const [ring, front] of [
    [0, true],
    [rings.length - 1, false],
  ] as [number, boolean][]) {
    const center = positions.length / 3
    push(X(rings[ring]) + (front ? -0.02 : 0.03), section(rings[ring]).cy, 0)
    for (let k = 0; k < RING; k += 1) {
      const a = ring * RING + k
      const b = ring * RING + ((k + 1) % RING)
      if (front) indices.push(center, a, b)
      else indices.push(center, b, a)
    }
  }
  const skin = new THREE.BufferGeometry()
  skin.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  skin.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  skin.setIndex(indices)
  skin.computeVertexNormals()
  add(skin, new THREE.MeshStandardMaterial({ map, roughness: 0.85 }))

  // La tête : le bec la suit ; lacet d'abord, puis tangage.
  const head = new THREE.Group()
  head.position.x = NECK_X
  head.rotation.order = 'ZYX'
  body.add(head)
  // Le cou : les sommets tournent autour d'un axe vertical, entièrement sur la tête, pas du tout sur le corps, avec un fondu entre les deux.
  const place = skin.getAttribute('position') as THREE.BufferAttribute
  const rest = Float32Array.from(place.array)
  const smooth = THREE.MathUtils.smoothstep
  const weight = Array.from({ length: place.count }, (_, at) => smooth(rest[at * 3 + 1], Y(250), Y(185)) * (1 - smooth(rest[at * 3], X(190), X(255))))
  let lastYaw = 0
  let lastPitch = 0
  const turnHead = (yaw: number, pitch: number): void => {
    if (Math.abs(yaw - lastYaw) < 1e-4 && Math.abs(pitch - lastPitch) < 1e-4) return
    lastYaw = yaw
    lastPitch = pitch
    for (let at = 0; at < place.count; at += 1) {
      const turn = yaw * weight[at]
      const [c, s] = [Math.cos(turn), Math.sin(turn)]
      const dx = rest[at * 3] - NECK_X
      const z = rest[at * 3 + 2]
      const x1 = dx * c + z * s
      const dy = rest[at * 3 + 1] - NECK_Y
      const bend = pitch * weight[at]
      const [cb, sb] = [Math.cos(bend), Math.sin(bend)]
      place.setXYZ(at, NECK_X + x1 * cb - dy * sb, NECK_Y + x1 * sb + dy * cb, -dx * s + z * c)
    }
    place.needsUpdate = true
    skin.computeVertexNormals()
    head.rotation.set(0, yaw, pitch)
    head.position.set(NECK_X + NECK_Y * Math.sin(pitch), NECK_Y - NECK_Y * Math.cos(pitch), 0)
  }

  // ---------- les formes plates extrudées (ailes, plumes de la queue) ----------
  const slab = (points: number[][], depth: number, bevel: number, look: THREE.Material, bevelSegments: number, curved: boolean): THREE.Mesh => {
    const shape = new THREE.Shape()
    const outline = points.map(([x, y]) => new THREE.Vector2(X(x), Y(y)))
    shape.moveTo(outline[0].x, outline[0].y)
    if (curved) shape.splineThru([...outline.slice(1), outline[0]])
    else for (const point of outline.slice(1)) shape.lineTo(point.x, point.y)
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments, curveSegments: 5 })
    geometry.translate(0, 0, -depth / 2)
    return new THREE.Mesh(geometry, look)
  }

  // Le bec : un cône (ou un tronc de cône au bout arrondi), coupé en deux pour s'ouvrir (le bas, un peu plus petit, rentre dans le haut ; les deux tournent autour de la charnière).
  const beakLook = look.beak
  const beak = add(new THREE.CylinderGeometry(beakLook.blunt, beakLook.radius, beakLook.length, 12), M.beak, head)
  if (beakLook.blunt > 0) add(new THREE.SphereGeometry(beakLook.blunt, 12, 8), M.beak, beak).position.y = beakLook.length / 2
  beak.rotation.z = Math.PI / 2 + beakLook.tilt
  beak.scale.z = beakLook.flat
  beak.position.set(X(beakLook.at[0]) - NECK_X, Y(beakLook.at[1]), 0)
  const hinge = new THREE.Vector3(X(beakLook.at[0]) - NECK_X + beakLook.hinge, Y(beakLook.at[1]) + beakLook.rise, 0)
  const upper = new THREE.Group()
  const jaw = new THREE.Group()
  for (const half of [upper, jaw]) {
    half.position.copy(hinge)
    head.add(half)
  }
  const lower = beak.clone()
  upper.add(beak)
  jaw.add(lower)
  for (const half of [beak, lower]) half.position.sub(hinge)
  jaw.scale.setScalar(0.88)
  // La huppe (la calotte rouge du pic) suit la tête.
  if (look.crest) {
    const crestLook = material(look.crest.color)
    for (const shape of look.crest.shapes) {
      const crest = slab(shape.points, shape.depth, shape.bevel, crestLook, 3, true)
      crest.geometry.translate(-NECK_X, 0, 0)
      crest.position.z = shape.z
      head.add(crest)
    }
  }

  // Les ailes : peintes comme le corps (un fond, et deux barres pour certaines espèces) ; chacune pend d'une charnière le long de son bord haut.
  const wingCanvas = document.createElement('canvas')
  wingCanvas.width = 380
  wingCanvas.height = 290
  const wingPaint = wingCanvas.getContext('2d')
  if (wingPaint) {
    wingPaint.scale(2, 2)
    wingPaint.translate(-170, -190)
    wingPaint.fillStyle = css(look.wing.base)
    wingPaint.fillRect(0, 0, 512, 512)
    if (look.wing.stripes !== null) {
      wingPaint.fillStyle = css(look.wing.stripes)
      for (const x of [232, 266]) {
        wingPaint.beginPath()
        wingPaint.moveTo(x, 180)
        wingPaint.lineTo(x + 15, 180)
        wingPaint.lineTo(x + 29, 340)
        wingPaint.lineTo(x + 14, 340)
        wingPaint.fill()
      }
    }
  }
  const wingMap = new THREE.CanvasTexture(wingCanvas)
  wingMap.colorSpace = THREE.SRGBColorSpace
  const wingLook = new THREE.MeshStandardMaterial({ map: wingMap, roughness: 0.85 })
  const wings = [1, -1].map((side) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(X(215), Y(203), side * 0.84)
    shoulder.rotation.y = side * 0.2
    shoulder.userData.side = side
    body.add(shoulder)
    const wing = slab(WING_SHAPE, 0.04, 0.14, wingLook, 8, false)
    const at = wing.geometry.getAttribute('position')
    const uv = wing.geometry.getAttribute('uv')
    for (let index = 0; index < at.count; index += 1) uv.setXY(index, (at.getX(index) * 100 + 255 - 170) / 190, 1 - (400 - at.getY(index) * 100 - 190) / 145)
    wing.geometry.translate(-X(215), -Y(203), 0)
    shoulder.add(wing)
    return shoulder
  })

  // La queue : des plumes en éventail, qui pivotent à leur base.
  const tail = new THREE.Group()
  tail.position.set(X(312), Y(264), 0)
  body.add(tail)
  for (const [z, turn, drop] of look.tail.feathers) {
    const feather = slab(FEATHER, look.tail.depth, look.tail.bevel, M.black, 3, true)
    feather.scale.x = look.tail.long
    feather.geometry.translate(-X(312), -Y(264), 0)
    feather.position.set(0, drop, z)
    feather.rotation.y = -turn
    tail.add(feather)
  }

  // ---------- les pattes ----------
  const UP = new THREE.Vector3(0, 1, 0)
  const bone = (from: THREE.Vector3, to: THREE.Vector3, thick: number, thin: number, parent: THREE.Object3D): void => {
    const span = to.clone().sub(from)
    const shaft = add(new THREE.CylinderGeometry(thin, thick, span.length(), 7), M.leg, parent)
    shaft.position.copy(from).addScaledVector(span, 0.5)
    shaft.quaternion.setFromUnitVectors(UP, span.normalize())
    add(new THREE.SphereGeometry(thin, 7, 5), M.leg, parent).position.copy(to)
  }
  const leg = (hipX: number, footX: number, footY: number, z: number): Leg => {
    const hip = new THREE.Group()
    hip.position.set(X(hipX), HIP_Y, z)
    bird.add(hip)
    const ankle = new THREE.Vector3(X(footX) - X(hipX), Y(footY - 14) - HIP_Y, 0)
    bone(new THREE.Vector3(), ankle, 0.12, 0.095, hip)
    // Le pied est contre-tourné : les doigts restent à plat.
    const foot = new THREE.Group()
    foot.position.copy(ankle)
    hip.add(foot)
    // Les doigts ont deux phalanges : ils se ferment autour d'une branche.
    const pad = new THREE.Vector3(0, Y(footY) - HIP_Y - ankle.y, 0)
    bone(new THREE.Vector3(), pad, 0.085, 0.06, foot)
    const toes = TOES.map(([dx, dz]) => {
      const len = Math.hypot(dx, dz) / 2
      const base = new THREE.Group()
      const p1 = new THREE.Group()
      const p2 = new THREE.Group()
      base.position.copy(pad)
      // (L'axe x local court le long du doigt.)
      base.rotation.y = Math.atan2(-dz, dx)
      p2.position.x = len
      p1.add(p2)
      base.add(p1)
      foot.add(base)
      bone(new THREE.Vector3(), new THREE.Vector3(len, 0, 0), 0.06, 0.052, p1)
      bone(new THREE.Vector3(), new THREE.Vector3(len, 0, 0), 0.052, 0.04, p2)
      return { p1, p2, len, across: (dx / (2 * len)) ** 2 }
    })
    return { hip, foot, toes, y: hip.position.y }
  }
  const legs = [leg(184, 187, 386, -0.32), leg(235, 238, 386, 0.32)]

  bird.traverse((object) => {
    if ((object as THREE.Mesh).isMesh) object.castShadow = false
  })
  const tip = new THREE.Vector3(
    X(beakLook.at[0]) - NECK_X - (beakLook.length / 2) * Math.cos(beakLook.tilt),
    Y(beakLook.at[1]) - (beakLook.length / 2) * Math.sin(beakLook.tilt),
    0,
  )
  return { bird, body, head, tip, wings, tail, upper, jaw, legs, turnHead, setEye }
}
