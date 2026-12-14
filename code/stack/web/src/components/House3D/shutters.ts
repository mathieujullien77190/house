import type * as THREE from 'three'
import type { ShutterCommand } from '@/types'

/** Les volets roulants dessinés dans la scène : le mot qui les désigne dans le nom du volet de la maison (« Volet cuisine », « Volet PC »…). */
export const SHUTTER_KEYS = ['cuisine', 'salon', 'pc', 'porte'] as const

/**
 * La part fermée d'un volet d'après son dernier ordre : descendu = fermé, monté = ouvert. Un arrêt (dont « Fermer à moitié ») ou aucun ordre
 * connu : à moitié. Les volets Somfy RTS ne disent pas où ils sont : c'est le dernier ordre de la maison qui fait foi, pas la télécommande murale.
 */
export const closedOf = (command: ShutterCommand | null): number => (command === 'down' ? 1 : command === 'up' ? 0 : 0.5)

/**
 * La clarté du ciel, de 0 (nuit) à 1 (plein soleil), d'après la météo : nuit, ciel dégagé (codes WMO 0 et 1), nuageux (2 et 3), ou
 * brouillard, pluie, neige. Sans météo lue, on se fie à l'heure : jour moyen de 8 h à 18 h.
 */
export const skyOf = (weather: { isDay: boolean; code: number } | null, hour: number): number => {
  if (!weather) return hour >= 8 && hour < 18 ? 0.7 : 0
  if (!weather.isDay) return 0
  return weather.code <= 1 ? 1 : weather.code <= 3 ? 0.7 : 0.45
}

/** Montre les lames d'un volet, depuis le haut, jusqu'à cette part fermée. */
const showSlats = (object: THREE.Object3D, level: number): void => {
  const shown = Math.round(object.children.length * level)
  object.children.forEach((slat, index) => (slat.visible = index < shown))
}

/**
 * Place chaque volet de la scène (un groupe de lames marqué par `userData.shutter`) à sa part fermée, gardée dans `userData.goal` (la vue
 * Matrix la lit). Rend la part de vitre découverte, de 0 à 1 (chaque fenêtre compte pour sa surface, `userData.area`) : de quoi doser la lumière du jour.
 */
export const applyShutters = (root: THREE.Object3D, closed: Record<string, number>): number => {
  let total = 0
  let open = 0
  root.traverse((object) => {
    const key = object.userData.shutter as string | undefined
    if (!key) return
    const part = closed[key] ?? 0.5
    object.userData.goal = part
    showSlats(object, part)
    const area = object.userData.area as number
    total += area
    open += area * (1 - part)
  })
  return total > 0 ? open / total : 0
}

/** Les fenêtres à volet de la scène : pour chacune, le nom de son volet et tout ce qui la dessine (cadre, vitre, lames). */
export const shutterWindows = (root: THREE.Object3D): { key: string; object: THREE.Object3D }[] => {
  const found: { key: string; object: THREE.Object3D }[] = []
  root.traverse((object) => {
    const key = object.userData.shutter as string | undefined
    if (key && object.parent) found.push({ key, object: object.parent })
  })
  return found
}
