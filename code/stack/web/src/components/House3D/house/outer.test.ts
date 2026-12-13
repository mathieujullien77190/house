import * as THREE from 'three'
import { stubCanvasContext } from '@/test/canvas'
import { BASE, ENTRY, MAST, MAST_CAMERA, NOOK_WINDOW, OUTER_WALL, REST, ROOM, SAS, WINDOWS } from '@/components/House3D/constants'
import { LOW } from '@/components/House3D/garden/constants'
import { kitchenMaps, kitchenMaterials } from '@/components/House3D/materials'
import { kindOf } from '@/components/House3D/merge'
import { outerWalls } from './outer'
import { wallKit } from './walls'
import type { Shell } from './walls'

/** Les murs extérieurs, dans un gros œuvre vide. */
const built = (): Shell => {
  const maps = kitchenMaps()
  const materials = kitchenMaterials(maps)
  const group = new THREE.Group()
  const shell: Shell = { group, materials, maps, floors: [], sill: new THREE.MeshStandardMaterial(), ...wallKit(group, materials) }
  outerWalls(shell)
  return shell
}
const boxOf = (mesh: THREE.Mesh) => (mesh.geometry as THREE.BoxGeometry).parameters
const colorOf = (mesh: THREE.Mesh) => (mesh.material as THREE.MeshStandardMaterial).color.getHex()
const boxes = (shell: Shell) => (shell.group.children as THREE.Mesh[]).filter((child) => child.geometry?.type === 'BoxGeometry')
/** Ce qui est dehors, devant l'entrée (marches, lanterne) : un groupe de genre `garden`, éclairé comme le jardin. */
const outsideOf = (shell: Shell) => shell.group.children.find((child) => child.name === 'garden') as THREE.Group

describe('outerWalls', () => {
  beforeEach(() => {
    stubCanvasContext(null)
  })

  it('30 cm de crépi, d’un seul matériau, tout contre les pans intérieurs', () => {
    const facade = boxes(built()).filter((mesh) => colorOf(mesh) === 0xeadfc6)
    expect(facade.length).toBeGreaterThan(30)
    expect(new Set(facade.map((piece) => piece.material)).size).toBe(1)
    // Tous de l'épaisseur du mur, sauf la peau du mur creusé par la niche des manteaux, plus mince (et le soubassement crépi du sas, en retrait).
    const thin = facade.filter((piece) => boxOf(piece).height !== BASE.rise + LOW && ![boxOf(piece).width, boxOf(piece).depth].some((side) => Math.abs(side - OUTER_WALL) < 1e-9))
    expect(thin).toHaveLength(1)
    expect(boxOf(thin[0]).width).toBeCloseTo(OUTER_WALL - SAS.nookDepth)
    expect(boxOf(thin[0]).height).toBe(SAS.nookTop)
    // Le mur ouest est tout contre le pan intérieur de la chambre d'invité, dehors.
    expect(facade[0].position.z).toBeCloseTo(REST.west - OUTER_WALL / 2 - 0.002)
    // Aucun morceau vide : sous une porte (bas à 0), il n'y a pas d'allège.
    for (const piece of facade) expect(Math.min(boxOf(piece).width, boxOf(piece).height, boxOf(piece).depth)).toBeGreaterThan(0.001)
  })

  it('un muret de soubassement par pan de façade, en retrait, qui tourne les coins d’équerre, en pierres jusqu’à la bande de béton du nord (crépi sous la fenêtre du sas)', () => {
    const base = boxes(built()).filter((mesh) => boxOf(mesh).height === BASE.rise + LOW)
    expect(base).toHaveLength(8)
    for (const piece of base) {
      expect(piece.position.y).toBeCloseTo(-(BASE.rise + LOW) / 2)
      expect(Math.min(boxOf(piece).width, boxOf(piece).depth)).toBeCloseTo(OUTER_WALL - BASE.setback)
    }
    // Chaque muret de pierres a sa propre image, à sa taille ; celui du sas est du crépi de la façade, sans image.
    const stones = base.filter((piece) => (piece.material as THREE.MeshStandardMaterial).map)
    expect(stones).toHaveLength(7)
    const maps = stones.map((piece) => (piece.material as THREE.MeshStandardMaterial).map as THREE.CanvasTexture)
    expect(new Set(maps).size).toBe(7)
    const [first] = stones
    expect((maps[0].image as HTMLCanvasElement).width).toBe(Math.ceil(Math.max(boxOf(first).width, boxOf(first).depth) * 256))
    const sas = base.find((piece) => !(piece.material as THREE.MeshStandardMaterial).map) as THREE.Mesh
    expect(colorOf(sas)).toBe(0xeadfc6)
    expect(sas.position.x).toBeCloseTo((SAS.south + SAS.north) / 2)
    // Le mur ouest fait deux angles : son muret est plus court de deux retraits. Le mur sud n'en fait qu'un, à l'est.
    const [west, south] = base
    expect(boxOf(west).width).toBeCloseTo(ROOM.xMax - ROOM.xMin + OUTER_WALL * 2 - BASE.setback * 2)
    expect(boxOf(south).depth).toBeCloseTo(ROOM.zMax + OUTER_WALL - REST.west - BASE.setback)
    // Le mur du bureau n'a pas d'angle : son muret va d'un bout à l'autre.
    expect(boxOf(base[3]).width).toBeCloseTo(ENTRY.x + 0.05 - ROOM.xMin)
  })

  it('un rebord blanc sous chaque fenêtre, dans toute l’épaisseur du mur, pas sous les portes ni sous la niche', () => {
    const sills = boxes(built()).filter((mesh) => colorOf(mesh) === 0xf4f4f1 && boxOf(mesh).height === 0.03)
    expect(sills).toHaveLength(9)
    expect(new Set(sills.map((sill) => sill.material)).size).toBe(1)
    // Celui de la fenêtre du sas couvre le mur est du nu intérieur au dehors, et déborde de 4 cm ; il est posé sur l'allège.
    const sasSill = sills.find((sill) => Math.abs(sill.position.x - SAS.window.z) < 1e-9) as THREE.Mesh
    expect(boxOf(sasSill).depth).toBeCloseTo(OUTER_WALL + 0.04)
    expect(sasSill.position.z - boxOf(sasSill).depth / 2).toBeCloseTo(SAS.east + 0.002)
    expect(sasSill.position.z + boxOf(sasSill).depth / 2).toBeCloseTo(SAS.east + OUTER_WALL + 0.042)
    expect(sasSill.position.y - 0.015).toBeCloseTo(SAS.window.bottom - 0.01)
    expect(boxOf(sasSill).width).toBeCloseTo(SAS.window.width + 0.06)
  })

  it('le sas : son parquet est inscrit, sa porte d’entrée a un seuil, deux marches carrelées devant sa porte du dehors', () => {
    const shell = built()
    expect(shell.floors).toEqual([[SAS.south, SAS.north, SAS.west, SAS.east]])
    expect(boxes(shell).filter((mesh) => mesh.material === shell.sill)).toHaveLength(1)
    // Les marches, carrelées de terre cuite : la première à la hauteur du sol de la maison, la seconde à mi-hauteur.
    expect(kindOf(outsideOf(shell).children[0])).toBe('garden')
    const steps = (outsideOf(shell).children as THREE.Mesh[]).filter((mesh) => mesh.geometry?.type === 'BoxGeometry' && Math.abs(boxOf(mesh).depth - 1.2) < 1e-9 && boxOf(mesh).width === 0.3 && mesh.position.y < 0)
    expect(steps.map((step) => boxOf(step).height)).toEqual([BASE.rise, BASE.rise / 2])
    expect(steps[0].position.y + BASE.rise / 2).toBeCloseTo(0)
    expect(steps[1].position.y - BASE.rise / 4).toBeCloseTo(-BASE.rise)
    expect(steps[1].material).toBe(steps[0].material)
    expect(steps[1].position.x).toBeCloseTo(steps[0].position.x - 0.3)
    expect(steps[0].position.z).toBeCloseTo((SAS.door[0] + SAS.door[1]) / 2)
    expect(((steps[0].material as THREE.MeshStandardMaterial).map as THREE.Texture).repeat.toArray()).toEqual([0.3, expect.closeTo(1.2)])
  })

  it('à côté des marches, côté est : un bloc crépi de 45 cm coiffé de terre cuite ; plus au sud, la grille d’aération de la cave et son tube blanc', () => {
    const outside = (outsideOf(built()).children as THREE.Mesh[]).filter((mesh) => mesh.geometry !== undefined)
    const steps = outside.filter((mesh) => mesh.geometry.type === 'BoxGeometry' && boxOf(mesh).width === 0.3)
    const block = outside.find((mesh) => mesh.geometry.type === 'BoxGeometry' && boxOf(mesh).width === 0.45 && boxOf(mesh).depth === 0.45) as THREE.Mesh
    expect(colorOf(block)).toBe(0xeadfc6)
    // Il monte 10 cm au-dessus du seuil, sous ses carreaux.
    expect(block.position.y + boxOf(block).height / 2).toBeCloseTo(0.08)
    expect(block.position.z - steps[0].position.z).toBeCloseTo(0.6 + 0.225)
    const cap = outside.find((mesh) => mesh.geometry.type === 'BoxGeometry' && Math.abs(boxOf(mesh).width - 0.46) < 1e-9) as THREE.Mesh
    expect(cap.position.y).toBeCloseTo(0.09)
    expect(((cap.material as THREE.MeshStandardMaterial).map as THREE.Texture).repeat.toArray()).toEqual([0.45, 0.45])
    // La grille : un cadre brun et un grillage sombre, contre le soubassement de la façade est, 90 cm au sud des marches ; le tube à côté.
    const frame = outside.find((mesh) => colorOf(mesh) === 0x5a4630) as THREE.Mesh
    const mesh = outside.find((part) => colorOf(part) === 0x1f1a16) as THREE.Mesh
    expect(boxOf(mesh)).toMatchObject({ width: 0.42, height: 0.2 })
    expect(frame.position.x).toBeCloseTo(SAS.south - OUTER_WALL - 1.5)
    expect(mesh.position.z).toBeGreaterThan(ROOM.zMax + OUTER_WALL - BASE.setback)
    const tube = outside.find((part) => part.geometry.type === 'CylinderGeometry' && colorOf(part) === 0xf2f2ee) as THREE.Mesh
    expect(tube.position.x).toBeCloseTo(frame.position.x - 0.27)
  })

  it('deux descentes d’eau, chacune coiffée d’un bout de chéneau ; celle de la cuisine, entre les deux fenêtres, finit dans un carré d’évacuation', () => {
    const outside = (outsideOf(built()).children as THREE.Mesh[]).filter((mesh) => mesh.geometry !== undefined)
    const pipes = outside.filter((mesh) => mesh.geometry.type === 'CylinderGeometry' && colorOf(mesh) === 0xd8c8a6 && (mesh.geometry as THREE.CylinderGeometry).parameters.height > 1)
    expect(pipes).toHaveLength(2)
    const [kitchen, sas] = pipes
    expect(kitchen.position.x).toBeCloseTo(ROOM.xMax + OUTER_WALL + 0.045)
    expect(kitchen.position.z).toBeCloseTo((WINDOWS.z[0] + WINDOWS.z[1]) / 2)
    expect(sas.position.x).toBeCloseTo(SAS.north + OUTER_WALL + 0.047)
    expect(sas.position.z).toBeCloseTo(ROOM.zMax + OUTER_WALL + 0.2)
    // Le chéneau : un fond, deux flancs et deux bouts, au-dessus de chaque descente.
    for (const pipe of pipes) {
      const channel = outside.filter((mesh) => mesh.geometry.type === 'BoxGeometry' && colorOf(mesh) === 0xd8c8a6 && Math.abs(mesh.position.z - pipe.position.z) < 0.3 && Math.abs(mesh.position.x - pipe.position.x) < 0.1)
      expect(channel).toHaveLength(5)
      for (const part of channel) expect(part.position.y).toBeGreaterThanOrEqual(ROOM.height - 0.05 - 1e-9)
    }
    const drain = outside.filter((mesh) => mesh.geometry.type === 'BoxGeometry' && [0.32, 0.26].includes(boxOf(mesh).width) && boxOf(mesh).width === boxOf(mesh).depth)
    expect(drain.map(colorOf)).toEqual([0x1f1a16, 0xa9a69e])
    for (const part of drain) {
      expect(part.position.z).toBeCloseTo(kitchen.position.z)
      expect(part.position.y).toBeCloseTo(-BASE.rise - LOW, 2)
    }
  })

  it('le robinet du jardin : à 1 m de la descente d’eau, sur le soubassement du mur nord, un col de laiton et une poignée rouge', () => {
    const outside = (outsideOf(built()).children as THREE.Mesh[]).filter((mesh) => mesh.geometry !== undefined)
    const handle = outside.find((mesh) => colorOf(mesh) === 0xc0392b) as THREE.Mesh
    const brass = outside.filter((mesh) => colorOf(mesh) === 0xb08d3a)
    expect(brass).toHaveLength(2)
    const [foot] = outside.filter((mesh) => mesh.geometry.type === 'SphereGeometry' && (mesh.geometry as THREE.SphereGeometry).parameters.radius === 0.052).sort((a, b) => a.position.y - b.position.y)
    expect(handle.position.z - foot.position.z).toBeCloseTo(1)
    for (const part of brass) expect(part.position.z).toBeCloseTo(handle.position.z)
    expect(handle.position.y).toBeCloseTo(-BASE.rise + 0.23)
  })

  it('la lanterne de l’entrée, à droite de la porte du sas vers 1,80 m, tournée vers le dehors : la lampe « Entrée dehors », sur sa platine', () => {
    const shell = built()
    const lantern = outsideOf(shell).children.find((child) => child.type === 'Group' && child.children.some((part) => part.userData.fixture === true)) as THREE.Group
    expect(lantern.position.y).toBe(1.8)
    expect(lantern.position.z).toBeCloseTo((SAS.door[1] + SAS.east) / 2)
    // Contre le mur sud du sas, la face vers le dehors (−x).
    expect(lantern.position.x).toBeCloseTo(SAS.south - OUTER_WALL - 0.002)
    expect(new THREE.Vector3(0, 0, 1).applyEuler(lantern.rotation).x).toBeCloseTo(-1)
    // Platine, bras, quatre montants, deux plateaux, pointe, verre, toit, ampoule.
    const bulb = lantern.children.find((part) => part.userData.fixture === true) as THREE.Mesh
    expect(bulb.userData.fixtureName).toBe('entrée dehors')
    expect(lantern.children.filter((part) => (part as THREE.Mesh).geometry?.type === 'ConeGeometry')).toHaveLength(1)
    expect(lantern.children.filter((part) => (part as THREE.Mesh).geometry?.type === 'CylinderGeometry')).toHaveLength(1)
  })

  it('le halo de la lanterne sur son mur : un voile de lumière caché, sans ombre, au dégradé qui s’éteint vers les bords', () => {
    const shell = built()
    const halos = shell.group.children.filter((child) => child.userData.halo !== undefined) as THREE.Mesh[]
    expect(halos).toHaveLength(1)
    const [halo] = halos
    expect(halo.userData).toEqual({ halo: 'entrée dehors', noShadow: true })
    expect(halo.visible).toBe(false)
    expect(halo.position.x).toBeCloseTo(SAS.south - OUTER_WALL - 0.012)
    expect(halo.position.z).toBeCloseTo((SAS.door[1] + SAS.east) / 2)
    const material = halo.material as THREE.MeshBasicMaterial
    expect([material.transparent, material.depthWrite, material.blending]).toEqual([true, false, THREE.AdditiveBlending])
    const { data, width } = (material.map as THREE.DataTexture).image as { data: Uint8Array; width: number }
    const alpha = (x: number, y: number): number => data[(y * width + x) * 4 + 3]
    expect(alpha(width / 2, width / 2)).toBeGreaterThan(240)
    expect(alpha(0, 0)).toBe(0)
    expect(alpha(width / 4, width / 2)).toBeGreaterThan(alpha(0, width / 2))
  })

  it('le soupirail de la cave sous la fenêtre du coin repas : un cadre clair, une vitre sombre et trois barreaux, dans le soubassement', () => {
    const shell = built()
    const vent = boxes(shell).filter((mesh) => mesh.position.y === -BASE.rise / 2 && mesh.position.x > ROOM.xMax + OUTER_WALL - BASE.setback)
    // Le cadre, la vitre, trois barreaux.
    expect(vent).toHaveLength(5)
    const [frame, glass, ...bars] = vent
    expect(boxOf(frame).depth).toBeCloseTo(0.55 + 0.06)
    expect(boxOf(glass).depth).toBeCloseTo(0.55)
    expect(boxOf(glass).height).toBeCloseTo(0.2)
    expect(colorOf(frame)).toBe(0xf1efe8)
    expect(glass.position.z).toBeCloseTo(NOOK_WINDOW.z)
    bars.forEach((bar, index) => expect(bar.position.z - NOOK_WINDOW.z).toBeCloseTo(((index - 1) * 0.55) / 3))
  })

  it('le poteau d’acier du sas, ses deux pattes, et la caméra du mât tournée vers la cage', () => {
    const shell = built()
    const mast = boxes(shell).find((mesh) => boxOf(mesh).height === MAST.tall) as THREE.Mesh
    expect(boxOf(mast)).toMatchObject({ width: 0.04, depth: 0.04 })
    expect(mast.position.toArray()).toEqual([MAST.x, MAST.from + MAST.tall / 2, MAST.z])
    // Il est dehors, écarté du mur.
    expect(MAST.z - 0.02).toBeGreaterThan(SAS.east + OUTER_WALL)
    const lugs = boxes(shell).filter((mesh) => mesh.material === mast.material && mesh !== mast)
    expect(lugs).toHaveLength(2)
    for (const lug of lugs) expect(lug.position.z).toBeLessThan(MAST.z)
    const cameras = shell.group.children.filter((child) => child.userData.camera !== undefined)
    expect(cameras.map((camera) => camera.userData.camera)).toEqual([MAST_CAMERA])
    expect(cameras[0].position.x).toBe(MAST.x)
    expect(cameras[0].position.y).toBeCloseTo(ROOM.height - 0.05)
    // Elle regarde vers le bas : le jardin est plus bas que le haut du mur.
    expect(cameras[0].getWorldDirection(new THREE.Vector3()).y).toBeLessThan(0)
  })
})
