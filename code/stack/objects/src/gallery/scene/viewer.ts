import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { boxOf } from './measure'

/** Le côté d'un carreau de la grille du sol, selon sa largeur (m). */
const cellOf = (side: number): number => (side <= 2 ? 0.1 : side <= 8 ? 0.5 : 1)

/** La vue d'un objet : posé au milieu d'une grille au sol, on tourne autour et on approche. */
export const createViewer = (host: HTMLElement) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  host.appendChild(renderer.domElement)
  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6b6257, 2))
  const sun = new THREE.DirectionalLight(0xffffff, 1.6)
  sun.position.set(3, 6, 4)
  scene.add(sun)
  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 200)
  const controls = new OrbitControls(camera, renderer.domElement)
  // Le clic molette tourne autour de l'objet comme le clic gauche (la molette, elle, approche) ; sans le défilement automatique du navigateur.
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.ROTATE, RIGHT: THREE.MOUSE.PAN }
  renderer.domElement.addEventListener('mousedown', (event) => {
    if (event.button === 1) event.preventDefault()
  })
  // L'objet est posé dans ce porteur : au milieu de la grille, son bas au sol.
  const holder = new THREE.Group()
  scene.add(holder)
  let grid: THREE.GridHelper | null = null
  let play: ((time: number) => void) | undefined
  let speed = 1
  let time = 0
  let last = 0

  const resize = (): void => {
    const width = Math.max(1, host.clientWidth)
    const height = Math.max(1, host.clientHeight)
    renderer.setSize(width, height)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(host)
  resize()

  const release = (object: THREE.Object3D): void => {
    object.traverse((child) => {
      const mesh = child as THREE.Mesh
      mesh.geometry?.dispose()
      for (const material of [mesh.material ?? []].flat()) material.dispose()
    })
  }

  const frameOn = (size: THREE.Vector3): void => {
    const largest = Math.max(size.x, size.y, size.z, 0.05)
    const side = Math.max(0.4, Math.ceil(largest * 2))
    if (grid) {
      scene.remove(grid)
      release(grid)
    }
    grid = new THREE.GridHelper(side, Math.round(side / cellOf(side)), 0x8a93a3, 0x8a93a3)
    Object.assign(grid.material, { transparent: true, opacity: 0.35 })
    scene.add(grid)
    controls.target.set(0, size.y / 2, 0)
    // Assez loin pour que l'objet tienne dans l'image, étroite sur un téléphone.
    const far = (largest * 1.9) / Math.min(1, camera.aspect)
    camera.position.set(far * 0.6, size.y / 2 + far * 0.4, far * 0.7)
    controls.update()
  }

  /** Montre un objet et rend sa taille (m). `reframe` : replace la vue (un autre objet) ; sinon elle reste (un réglage). */
  const show = (object: THREE.Object3D, reframe: boolean, animate?: (time: number) => void): THREE.Vector3 => {
    for (const old of [...holder.children]) {
      holder.remove(old)
      release(old)
    }
    play = animate
    holder.position.set(0, 0, 0)
    holder.add(object)
    const box = boxOf(holder)
    const size = box.getSize(new THREE.Vector3())
    const middle = box.getCenter(new THREE.Vector3())
    holder.position.set(-middle.x, -box.min.y, -middle.z)
    if (reframe) frameOn(size)
    return size
  }

  renderer.setAnimationLoop((now: number) => {
    const step = Math.min(0.1, Math.max(0, (now - last) / 1000))
    last = now
    if (play) {
      time += step * speed
      play(time)
    }
    renderer.render(scene, camera)
  })

  return {
    show,
    /** La vitesse de l'animation : 0 pour la pause. */
    pace: (value: number): void => {
      speed = value
    },
    dispose: (): void => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      controls.dispose()
      release(scene)
      renderer.dispose()
      renderer.domElement.remove()
    },
  }
}

export type Viewer = ReturnType<typeof createViewer>
