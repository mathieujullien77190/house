// Generates web/src/components/House3D/garden/birds/animated/data.ts from the bird viewer folder:
// moineau/*.obj + root palette (sparrow), bodies.js + palettes and rigs embedded in index.html (other birds), anim/*.json (Unity clips).
// Usage: node code/stack/tools/build-birds.mjs <viewer folder>     (run the folder's own build.mjs first)
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateSync } from 'node:zlib'
import * as THREE from '../web/node_modules/three/build/three.module.js'
import { OBJLoader } from '../web/node_modules/three/examples/jsm/loaders/OBJLoader.js'
import { mergeVertices } from '../web/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js'

const here = dirname(fileURLToPath(import.meta.url))
const source = process.argv[2]
if (!source) throw new Error('usage: node build-birds.mjs <viewer folder>')
const out = join(here, '../web/src/components/House3D/garden/birds/animated/data.ts')
const FPS = 24

// Clips of each bird, under the names the app uses. The goldfinch has no pecking nor leaning clip: the sparrow's (same skeleton) are used.
// The pigeon's second idle takes its beak to the ground: it is its pecking.
const PASSERINE = { walk: 'Sparrow_walk_take', glide: 'Sparrow_glide_take', land: 'Sparrow_land_take' }
const TIT = { ...PASSERINE, idle: 'Tit_idle_take', lean: 'Tit_idleVar1_take', peck: 'tit_idlevar2_take', fly: 'Tit_fly_take' }
const BIRDS = {
  sparrow: {
    rig: 'passerine',
    clips: { ...PASSERINE, idle: 'Sparrow_idle_take', lean: 'Sparrow_idle_var1_take', peck: 'Sparrow_idle_var2_take', fly: 'Sparrow_fly_take' },
  },
  greatTit: { group: 'Mésange charbonnière', rig: 'passerine', clips: TIT },
  crestedTit: { group: 'Mésange huppée', rig: 'passerine', clips: TIT },
  goldfinch: {
    group: 'Chardonneret',
    rig: 'passerine',
    clips: {
      idle: 'Goldfinch_idle_take', sing: 'Goldfinch_sing', lean: 'Sparrow_idle_var1_take', peck: 'Sparrow_idle_var2_take',
      walk: 'Goldfinch_walk', fly: 'Goldfinch_fly_take', glide: 'Goldfinch_glide', land: 'Goldfinch_land_take',
    },
  },
  fox: {
    group: 'Renard',
    rig: 'Fox',
    clips: { idle: 'fox_idle_take', lean: 'fox_idle_var1_take', walk: 'fox_walk_take', turn: 'fox_turn_take' },
  },
  pigeon: {
    group: 'Pigeon ramier',
    rig: 'Pigeon',
    clips: {
      idle: 'Pigeon_idle_take', peck: 'Pigeon_idleVar1_take', walk: 'Pigeon_walk_take', takeoff: 'Pigeon_takeoff_take',
      fly: 'Pigeon_fly_take', glide: 'Pigeon_glide_take', land: 'Pigeon_land_take',
    },
  },
}

// PNG, 8-bit RGB or RGBA, not interlaced, decoded to RGBA rows from the top.
const readPng = (data) => {
  const width = data.readUInt32BE(16)
  const height = data.readUInt32BE(20)
  const size = data[25] === 6 ? 4 : 3
  if (data[24] !== 8 || (data[25] !== 6 && data[25] !== 2) || data[28]) throw new Error('unsupported PNG')
  const chunks = []
  for (let at = 8; at < data.length; at += 12 + data.readUInt32BE(at)) {
    if (data.toString('ascii', at + 4, at + 8) === 'IDAT') chunks.push(data.subarray(at + 8, at + 8 + data.readUInt32BE(at)))
  }
  const raw = inflateSync(Buffer.concat(chunks))
  const line = width * size
  const pixels = Buffer.alloc(line * height)
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (line + 1)]
    for (let x = 0; x < line; x += 1) {
      const a = x >= size ? pixels[y * line + x - size] : 0
      const b = y ? pixels[(y - 1) * line + x] : 0
      const c = y && x >= size ? pixels[(y - 1) * line + x - size] : 0
      const p = a + b - c
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c
      pixels[y * line + x] = (raw[y * (line + 1) + 1 + x] + [0, a, b, (a + b) >> 1, paeth][filter]) & 255
    }
  }
  const rgba = Buffer.alloc(width * height * 4, 255)
  for (let i = 0; i < width * height; i += 1) pixels.copy(rgba, i * 4, i * size, i * size + 3)
  return { width, height, data: rgba.toString('base64') }
}

const page = readFileSync(join(source, 'index.html'), 'utf8')
const palettes = new Map([...page.matchAll(/data-palette="(\w+)">data:image\/png;base64,([^<]*)</g)].map((m) => [m[1], Buffer.from(m[2].trim(), 'base64')]))
// How the viewer binds each species (bind pose, straightening, forced rotations, joint names).
const rigs = JSON.parse(page.match(/<script type="text\/plain" data-rigs>([\s\S]*?)<\/script>/)[1])
const bodies = JSON.parse(readFileSync(join(source, 'bodies.js'), 'utf8').replace(/^window\.BODIES = /, '').replace(/;\s*$/, ''))

// Unity AnimationClips.
const AXES = ['m_X', 'm_Y', 'm_Z', 'm_W']
const flat = (v) => (typeof v === 'number' || typeof v === 'string' ? [v] : AXES.filter((a) => a in v).map((a) => v[a]))
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : null)
const curves = (list = []) => list.map((c) => ({
  path: c.m_Path,
  order: c.m_Curve.m_RotationOrder,
  keys: c.m_Curve.m_Curve.map((k) => [k.m_Time, ...[k.m_Value, k.m_InSlope, k.m_OutSlope].flatMap(flat).map(num)]),
}))
const library = new Map()
const copy = (f) => (/\(\d+\)\.json$/.test(f) ? 1 : 0)
for (const f of readdirSync(join(source, 'anim')).filter((f) => f.endsWith('.json')).sort((a, b) => copy(a) - copy(b) || a.localeCompare(b))) {
  const a = JSON.parse(readFileSync(join(source, 'anim', f), 'utf8'))
  if (!a.m_MuscleClip || library.has(a.m_Name)) continue
  library.set(a.m_Name, {
    length: a.m_MuscleClip.m_StopTime,
    pos: curves(a.m_PositionCurves),
    rot: curves(a.m_EulerCurves),
    quat: curves(a.m_RotationCurves),
    scale: curves(a.m_ScaleCurves),
    vis: curves(a.m_FloatCurves?.filter((c) => c.m_Attribute === 'm_Enabled')),
  })
}
const clipOf = (name) => {
  if (!library.has(name)) throw new Error(`missing clip ${name}`)
  return library.get(name)
}

// Same conventions as the viewer: Unity (left handed) to three.js is a mirror on X.
const ORDERS = ['ZYX', 'YZX', 'XZY', 'ZXY', 'YXZ', 'XYZ']
const rad = THREE.MathUtils.degToRad
const sample = (keys, t) => {
  const n = (keys[0].length - 1) / 3
  const value = (k) => k.slice(1, 1 + n)
  if (t <= keys[0][0]) return value(keys[0])
  if (t >= keys.at(-1)[0]) return value(keys.at(-1))
  let lo = 0
  while (keys[lo + 1][0] <= t) lo += 1
  const a = keys[lo]
  const b = keys[lo + 1]
  const dt = b[0] - a[0]
  const s = (t - a[0]) / dt
  const s2 = s * s
  const s3 = s2 * s
  return value(a).map((p0, i) => {
    const m0 = a[1 + 2 * n + i]
    const m1 = b[1 + n + i]
    if (m0 === null || m1 === null) return p0
    return (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * dt * m0 + (-2 * s3 + 3 * s2) * b[1 + i] + (s3 - s2) * dt * m1
  })
}
const CHANNELS = [
  ['pos', 0, (b, v) => b.position.set(-v[0], v[1], v[2])],
  ['rot', 3, (b, v, c) => b.rotation.set(rad(v[0]), rad(-v[1]), rad(-v[2]), ORDERS[c.order])],
  ['quat', 3, (b, v) => b.quaternion.set(v[0], -v[1], -v[2], v[3]).normalize()],
  ['scale', 7, (b, v) => b.scale.set(v[0], v[1], v[2])],
]
const applyCurves = (rig, clip, t) => {
  for (const [channel, , apply] of CHANNELS) for (const c of clip[channel]) { const b = rig.bones.get(c.path); if (b) apply(b, sample(c.keys, t), c) }
}
const read = (b) => [...b.position.toArray(), ...b.quaternion.toArray(), ...b.scale.toArray()]

// A bird's skeleton in its bind pose (the one matching its meshes).
const buildRig = (spec, body) => {
  const config = rigs[spec.rig] ?? { bind: ['Sparrow_idle_take', 0] }
  const [bindName, bindTime] = config.bind
  const own = [...new Set([bindName, ...Object.values(spec.clips)])].map(clipOf)
  const rig = { bones: new Map(), joint: {}, root: new THREE.Group(), joints: config.joints ?? null }
  const paths = new Set()
  for (const c of own) for (const [channel] of CHANNELS) for (const curve of c[channel]) paths.add(curve.path)
  for (const path of [...paths].sort((a, b) => a.length - b.length)) {
    const segments = path.split('/')
    segments.forEach((name, i) => {
      const sub = segments.slice(0, i + 1).join('/')
      if (rig.bones.has(sub)) return
      const bone = new THREE.Bone()
      bone.name = name
      rig.bones.set(sub, bone)
      rig.joint[name] = bone
      ;(rig.bones.get(segments.slice(0, i).join('/')) ?? rig.root).add(bone)
    })
  }
  applyCurves(rig, clipOf(spec.clips.idle), 0)
  applyCurves(rig, clipOf(bindName), bindTime)
  if (config.straighten) {
    for (const b of Object.values(rig.joint)) {
      if (/_[FR]?[LR](_|$)/.test(b.name)) continue
      const q = b.quaternion
      b.quaternion.slerp(new THREE.Quaternion(q.x, -q.y, -q.z, q.w), 0.5)
      b.position.x = 0
    }
  }
  for (const [name, degrees] of Object.entries(config.bindRotations ?? {})) rig.joint[name].rotation.set(...degrees.map(rad))
  const world = () => { rig.root.updateMatrixWorld(true); return Object.fromEntries(Object.entries(rig.joint).map(([n, b]) => [n, b.getWorldPosition(new THREE.Vector3())])) }
  rig.bindWorld = world()
  // Bones without a position curve (the pigeon's legs): placed from the geometry.
  const positioned = new Set(own.flatMap((c) => c.pos.map((x) => x.path)))
  const missing = [...rig.bones].filter(([path]) => !positioned.has(path) && /leg_/.test(path))
  if (missing.length && body) {
    const stats = jointStats(body.primitives)
    const names = jointNames('corps', stats, rig)
    const centre = new Map([...names].map(([id, n]) => [n, stats.get(id).c]))
    for (const [, bone] of missing) {
      const [, s, k] = bone.name.match(/leg_([A-Z]+)_joint_(\d)/) ?? []
      const above = centre.get(`leg_${s}_joint_${k - 1}`)
      const found = centre.get(bone.name)
      if (!above || !found) continue
      bone.parent.updateMatrixWorld(true)
      bone.position.copy(bone.parent.worldToLocal(above.clone().lerp(found, 0.5)))
      bone.updateMatrixWorld(true)
    }
    rig.bindWorld = world()
  }
  rig.list = [...rig.bones.values()]
  return rig
}

const decode = (text, Type) => { const b = Buffer.from(text, 'base64'); return new Type(Uint8Array.from(b).buffer) }
// The GLB files carry no bone names: they are deduced from positions and index order, as in the viewer.
function jointStats(primitives) {
  const stats = new Map()
  for (const p of primitives) {
    const position = decode(p.position, Float32Array)
    const joints = decode(p.joints, Uint16Array)
    const weights = decode(p.weights, Float32Array)
    for (let i = 0; i < position.length / 3; i += 1) {
      for (let k = 0; k < 4; k += 1) {
        const w = weights[i * 4 + k] ** 2
        if (w < 0.0001) continue
        const id = joints[i * 4 + k]
        if (!stats.has(id)) stats.set(id, { sum: 0, c: new THREE.Vector3() })
        const s = stats.get(id)
        s.sum += w
        s.c.x += position[i * 3] * w
        s.c.y += position[i * 3 + 1] * w
        s.c.z += position[i * 3 + 2] * w
      }
    }
  }
  for (const s of stats.values()) s.c.divideScalar(s.sum)
  return new Map([...stats].sort((a, b) => a[0] - b[0]))
}
function jointNames(label, stats, rig) {
  if (rig.joints && label === 'corps') return new Map([...stats.keys()].map((id) => [id, rig.joints[id] ?? 'pelvis_joint']))
  const names = new Map()
  const side = (c) => (c.x > 0 ? 'L' : 'R')
  const has = (n) => n in rig.joint
  const chain = (ids, list) => { const available = list.filter(has); ids.forEach((id, i) => names.set(id, available[Math.min(i, available.length - 1)])) }
  const bySide = (ids, list) => { for (const s of ['L', 'R']) chain(ids.filter((id) => side(stats.get(id).c) === s), list(s)) }
  const ids = [...stats.keys()]
  if (label === 'ailes fermées' || label === 'plumes' || label === 'plumes de queue') {
    const [first, ...others] = ids
    names.set(first, label === 'plumes de queue' ? 'tail_joint' : 'spine_joint')
    bySide(others, (s) => (label === 'ailes fermées' ? [`wing_${s}_closed_joint_1`, `wing_${s}_closed_joint_2`] : label === 'plumes' ? [`feathers_${s}_joint`] : [`tail_${s}_joint`]))
    return names
  }
  if (label === 'ailes ouvertes') { bySide(ids, (s) => [`wing_${s}_open_joint_1`, `wing_${s}_open_joint_2`]); return names }
  const { pelvis_joint: pelvis, spine_joint: spine } = rig.bindWorld
  const legs = []
  const upper = []
  const rear = []
  for (const [id, s] of stats) {
    const c = s.c
    if (c.z < -0.08) rear.push(id)
    else if (Math.abs(c.x) > 0.008 && c.y < spine.y * 0.88) legs.push(id)
    else if (c.z > spine.z + 0.035 && c.y > spine.y + 0.025) upper.push(id)
    else names.set(id, Math.abs(c.y - pelvis.y) < 0.012 ? 'pelvis_joint' : 'spine_joint')
  }
  bySide(legs, (s) => [`leg_${s}_joint_1`, `leg_${s}_joint_2`, `leg_${s}_joint_3`])
  chain(upper, ['neck_joint_1', 'head_joint', 'beack_joint', 'eyes_joint'])
  rear.forEach((id, i) => { const mine = `tail_${side(stats.get(id).c)}_joint`; names.set(id, i > 0 && has(mine) ? mine : 'tail_joint') })
  return names
}

// Sparrow (OBJ, no weights): deduced piece by piece (connected components).
const parts = (position) => {
  const ids = new Map()
  const parent = []
  const find = (i) => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i }
  const vid = Array.from({ length: position.count }, (_, i) => {
    const k = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(5)).join()
    if (!ids.has(k)) { ids.set(k, parent.length); parent.push(parent.length) }
    return ids.get(k)
  })
  for (let i = 0; i < vid.length; i += 3) { parent[find(vid[i + 1])] = find(vid[i]); parent[find(vid[i + 2])] = find(vid[i]) }
  const found = new Map()
  vid.forEach((v, i) => { const r = find(v); if (!found.has(r)) found.set(r, []); found.get(r).push(i) })
  return [...found.values()]
}
const influence = (rig, kind, v, box) => {
  const c = box.getCenter(new THREE.Vector3())
  const side = c.x > 0 ? 'L' : 'R'
  const one = (name) => [name, name, 0]
  if (kind === 'wings_closed_mesh') return one(`wing_${side}_closed_joint_1`)
  if (kind === 'feathers_mesh') return one(`feathers_${side}_joint`)
  if (kind === 'wings_open_mesh') {
    const elbow = Math.abs(rig.bindWorld[`wing_${side}_open_joint_2`].x)
    return [`wing_${side}_open_joint_1`, `wing_${side}_open_joint_2`, THREE.MathUtils.smoothstep(Math.abs(v.x), elbow - 0.02, elbow + 0.02)]
  }
  if (kind === 'feathers_tail_mesh') return one(box.max.x - box.min.x > 0.1 ? 'tail_joint' : `tail_${side}_joint`)
  if (box.max.y < 0.015) return one(`leg_${side}_joint_3`)
  if (box.min.y < 0.02 && box.max.y < 0.08) return [`leg_${side}_joint_1`, `leg_${side}_joint_3`, THREE.MathUtils.clamp(1 - v.y / 0.055, 0, 1)]
  if (box.max.y < 0.085 && Math.abs(c.x) > 0.015) return one(`leg_${side}_joint_1`)
  if (c.z < -0.08) return one('tail_joint')
  if (c.z > 0.08 && c.y < 0.183) return one('beack_joint')
  if (c.y > 0.165) return one('head_joint')
  return one('spine_joint')
}

const b64 = (array) => Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString('base64')
const q = (values, scale, Type = Int16Array) => Type.from(values, (v) => Math.round(v * scale))
// A non indexed geometry with uv (v from the top of the palette), skinIndex and skinWeight (4 per vertex) -> the stored mesh.
const pack = (name, geometry) => {
  const merged = mergeVertices(geometry)
  const a = merged.attributes
  return {
    name,
    position: b64(q(a.position.array, 10000)),
    normal: b64(q(a.normal.array, 127, Int8Array)),
    uv: b64(q(a.uv.array, 16384)),
    skinIndex: b64(Uint8Array.from(a.skinIndex.array)),
    skinWeight: b64(q(a.skinWeight.array, 255, Uint8Array)),
    index: b64(Uint16Array.from(merged.index.array)),
  }
}
const index = (rig, name) => {
  const i = rig.list.indexOf(rig.joint[name])
  if (i < 0) throw new Error(`no bone ${name}`)
  return i
}

const sparrowMeshes = (rig) => readdirSync(join(source, 'moineau')).filter((f) => f.endsWith('.obj')).sort().map((file) => {
  const kind = file.replace(/(_\d+)?\.obj$/i, '')
  const found = []
  new OBJLoader().parse(readFileSync(join(source, 'moineau', file), 'utf8')).traverse((o) => { if (o.isMesh) found.push(o) })
  const geometry = found[0].geometry
  const { position, uv } = geometry.attributes
  const si = new Uint16Array(position.count * 4)
  const sw = new Float32Array(position.count * 4)
  const v = new THREE.Vector3()
  for (const part of parts(position)) {
    const box = new THREE.Box3()
    for (const i of part) box.expandByPoint(v.fromBufferAttribute(position, i))
    for (const i of part) {
      const [a, b, w] = influence(rig, kind, v.fromBufferAttribute(position, i).clone(), box)
      si.set([index(rig, a), index(rig, b)], i * 4)
      sw.set([1 - w, w], i * 4)
    }
  }
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - uv.getY(i))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4))
  return pack(kind === 'body_mesh' ? 'body' : kind, geometry)
})

const PIECES = { corps: 'body', 'ailes fermées': 'wings_closed_mesh', 'ailes ouvertes': 'wings_open_mesh', plumes: 'feathers_mesh', 'plumes de queue': 'feathers_tail_mesh' }
const glbMeshes = (rig, pieces) => pieces.map((piece) => {
  const names = jointNames(piece.label, jointStats(piece.primitives), rig)
  if (piece.primitives.length !== 1) throw new Error(`${piece.name}: expected one primitive`)
  const p = piece.primitives[0]
  const joints = decode(p.joints, Uint16Array)
  const weights = decode(p.weights, Float32Array)
  const si = Uint16Array.from(joints, (j, i) => (weights[i] > 0.01 ? index(rig, names.get(j)) : 0))
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(decode(p.position, Float32Array), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(decode(p.normal, Float32Array), 3))
  geometry.setAttribute('uv', new THREE.BufferAttribute(decode(p.uv, Float32Array), 2))
  geometry.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4))
  geometry.setAttribute('skinWeight', new THREE.BufferAttribute(weights, 4))
  geometry.setIndex(new THREE.BufferAttribute(decode(p.index, Uint32Array), 1))
  return pack(PIECES[piece.label], geometry.toNonIndexed())
})

const textures = {}
const rootPng = readdirSync(source).filter((f) => f.endsWith('.png'))
const birds = Object.fromEntries(Object.entries(BIRDS).map(([kind, spec]) => {
  const pieces = spec.group ? bodies.filter((b) => b.group.endsWith(`· ${spec.group}`)) : null
  if (pieces && !pieces.length) throw new Error(`bodies.js: ${spec.group} missing`)
  const rig = buildRig(spec, pieces?.find((p) => p.label === 'corps'))
  const palette = pieces ? pieces[0].palette : 'moineau'
  textures[palette] ??= readPng(pieces ? palettes.get(palette) : readFileSync(join(source, rootPng[0])))
  const meshes = pieces ? glbMeshes(rig, pieces) : sparrowMeshes(rig)
  const bones = rig.list.map((b) => ({ name: b.name, parent: rig.list.indexOf(b.parent), rest: read(b).map((v) => +v.toFixed(6)) }))
  return [kind, { palette, bones, meshes, clips: spec.clips }]
}))

// Clips sampled at FPS, track by track, independent of the bird: only the channels the clip drives (one value if it does not move).
const clips = Object.fromEntries([...new Set(Object.values(BIRDS).flatMap((b) => Object.values(b.clips)))].map((name) => {
  const clip = clipOf(name)
  const frames = Math.round(clip.length * FPS) + 1
  const tracks = []
  for (const [channel, from, apply] of CHANNELS) {
    for (const c of clip[channel]) {
      const bone = new THREE.Bone()
      const scale = from === 3 ? 32767 : 10000
      let values = Array.from({ length: frames }, (_, f) => { apply(bone, sample(c.keys, (clip.length * f) / (frames - 1)), c); return read(bone).slice(from, from + (from === 3 ? 4 : 3)) })
      if (values.every((x) => x.every((v, i) => Math.abs(v - values[0][i]) < 2 / scale))) values = [values[0]]
      tracks.push({ bone: c.path.split('/').pop(), from, data: b64(q(values.flat(), scale)) })
    }
  }
  const visible = {}
  for (const c of clip.vis) {
    const piece = [[/closed/, 'wings_closed_mesh'], [/wings_open/, 'wings_open_mesh'], [/tail/, 'feathers_tail_mesh'], [/feathers/, 'feathers_mesh']].find(([re]) => re.test(c.path))
    if (piece) visible[piece[1]] = Array.from({ length: frames }, (_, f) => (sample(c.keys, (clip.length * f) / (frames - 1))[0] > 0.5 ? 1 : 0)).join('')
  }
  return [name, { length: +clip.length.toFixed(4), tracks, visible }]
}))

const text = `// Fichier généré par \`code/stack/tools/build-birds.mjs\`, ne pas modifier à la main : les oiseaux animés (maillages, palettes, squelettes,
// animations), d'après le banc d'essai \`testObj\`. Tableaux binaires en base64 : positions et échelles au 1/10 000, normales au 1/127,
// uv au 1/16 384, poids au 1/255, quaternions au 1/32 767 ; palettes en RGBA, ligne du haut d'abord. Unités du modèle ; ils regardent vers +z.
import type { BirdData } from './types'

export const DATA: BirdData = ${JSON.stringify({ textures, birds, clips })}
`
writeFileSync(out, text)
console.log(out, Math.round(text.length / 1024), 'kB')
