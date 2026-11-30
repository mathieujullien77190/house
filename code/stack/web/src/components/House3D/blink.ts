import type * as THREE from 'three'

/**
 * Les voyants du switch (marqués `userData.blink`, leur rang) clignotent comme ceux de prises RJ45, chacun à son rythme : les pairs sont des voyants de lien (verts, presque
 * toujours allumés, un bref clin de temps en temps), les impairs des voyants d'activité (jaunes, qui papillotent sans arrêt). Une image n'est redemandée (`invalidate`) que si l'un
 * d'eux change, et rien ne change quand la vue est hors de l'écran (`isVisible`). `dispose` arrête le minuteur.
 */
export const createSwitchBlink = (root: THREE.Object3D, isVisible: () => boolean, invalidate: () => void): { dispose: () => void } => {
  const blinkers: { light: THREE.MeshBasicMaterial; link: boolean; on: boolean; next: number }[] = []
  root.traverse((object) => {
    if (object.userData.blink !== undefined) blinkers.push({ light: (object as THREE.Mesh).material as THREE.MeshBasicMaterial, link: (object.userData.blink as number) % 2 === 0, on: true, next: 0 })
  })
  const timer = setInterval(() => {
    if (!isVisible() || blinkers.length === 0) return
    const now = performance.now()
    let changed = false
    for (const blinker of blinkers) {
      if (now < blinker.next) continue
      blinker.on = !blinker.on
      // Lien : allumé 2 à 7 s, éteint 0,1 s. Activité : allumé ou éteint 60 à 400 ms.
      blinker.next = now + (blinker.link ? (blinker.on ? 2000 + Math.random() * 5000 : 100) : 60 + Math.random() * 340)
      blinker.light.color.set(blinker.on ? (blinker.link ? 0x35d06a : 0xf2c531) : 0x1c2a1e)
      changed = true
    }
    if (changed) invalidate()
  }, 60)
  return { dispose: () => clearInterval(timer) }
}
