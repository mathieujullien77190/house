import type * as THREE from 'three'
import { barCorner, chromeMaterial, cornerTray, cuttingBoard, darkPlastic, kettle, kettleHandle, microwave, toaster, wifiExtender } from '@house/objects/kitchen'
import { CABINET, COUNTER_TOP, KITCHEN, PARTITION, ROOM } from '@/components/House3D/constants'
import { shifted, spread } from '@/components/House3D/place'

/** Où sont posés, au bout du plan de travail côté fenêtres, le four à micro-ondes, puis à sa gauche le grille-pain et la bouilloire (m). */
const MICROWAVE = { x: ROOM.xMax - 0.22, z: 1.02 }
const TOASTER_Z = MICROWAVE.z - 0.4
const KETTLE = { x: MICROWAVE.x - 0.03, z: TOASTER_Z - 0.24 }

/**
 * Tout ce qui est posé sur le plan de travail (les objets sont ceux de `@house/objects`, ici seulement leur place) : au bout côté fenêtres, le micro-ondes et sur
 * lui le répéteur WiFi, à sa gauche le grille-pain et la bouilloire (son anse côté cuisine) ; à droite de la plaque, la planche à découper ; dans le coin du
 * fond, le plateau de la lavande et des bananes ; le long du mur du bar, le coin des couteaux et des épices. Le chrome et le noir sont partagés d'un objet à l'autre.
 */
export const counterObjects = (group: THREE.Group): void => {
  const chrome = chromeMaterial()
  const dark = darkPlastic()
  spread(group, microwave(), MICROWAVE.x, COUNTER_TOP, MICROWAVE.z)
  // Le répéteur garde son groupe, qui porte ses marques.
  group.add(shifted(wifiExtender(), MICROWAVE.x, COUNTER_TOP + 0.29, MICROWAVE.z))
  spread(group, toaster({ chrome, dark }), MICROWAVE.x - 0.02, COUNTER_TOP, TOASTER_Z)
  spread(group, kettle({ chrome, dark }), KETTLE.x, COUNTER_TOP, KETTLE.z)
  spread(group, cuttingBoard(), 0.47, COUNTER_TOP, KITCHEN.zMin + CABINET.depth - 0.2)
  spread(group, cornerTray(), ROOM.xMax - 0.24, COUNTER_TOP, KITCHEN.zMin + 0.24)
  spread(group, barCorner({ dark }), KITCHEN.xMin + PARTITION.ledge, COUNTER_TOP, KITCHEN.zMin)
  spread(group, kettleHandle({ dark }), KETTLE.x, COUNTER_TOP, KETTLE.z)
}
