import * as THREE from 'three'
import { mosquitoNet } from '@house/objects/mosquitoNet'
import { spread } from '@/components/House3D/place'
import { loungeMaterials, loungeSeat, loungeTable } from '@house/objects/garden'
import { facing } from '@/components/House3D/primitives'
import { DECK, GRASS } from './constants'
import { SITE } from './layout'

/**
 * Le salon de jardin, sur la terrasse en ipé : un canapé de trois places le dos à la cage (il regarde le jardin), une table
 * basse devant lui, et deux fauteuils (le même siège, à une place) face à face aux deux bouts de la table. Métal crème, corde, coussins beiges.
 */
export const lounge = (group: THREE.Group): void => {
  const { cageZ1, treeX } = SITE
  const m = loungeMaterials()
  // (Le salon reste à sa place quand la terrasse s'agrandit vers le jardin : à 3 m de son bord côté cage.)
  const far = cageZ1 - 0.4 - 3
  const set = new THREE.Group()
  set.position.set(treeX, DECK.top, far)
  // Le canapé tourne le dos à la cage (et au bac du laurier, juste derrière lui) : il regarde le jardin.
  const sofa = facing(loungeSeat(3, m), 0, -1)
  sofa.position.set(0, 0, 1.4)
  const low = loungeTable(m)
  low.position.set(0, 0, 0.5)
  set.add(sofa, low)
  for (const side of [-1, 1]) {
    const chair = facing(loungeSeat(1, m), -side, 0)
    chair.position.set(side * 1.25, 0, 0.5)
    set.add(chair)
  }
  // Tout le salon (meubles et écarts entre eux) est 20 % plus petit que ses cotes de départ.
  set.scale.setScalar(0.8)
  group.add(set)
  // La moustiquaire (`mosquitoNet`) englobe tout le salon. (Son côté cage s'arrête 10 cm avant le bac du laurier, derrière le canapé.)
  const net = { wide: 3.6, deep: 2.35, tall: 2, z: far + 0.575 }
  // Les piquets traversent la terrasse (elle est percée pour eux) et sont plantés dans le sol dessous.
  spread(group, mosquitoNet({ wide: net.wide, deep: net.deep, tall: net.tall, floor: DECK.top, foot: GRASS - 0.1 }), treeX, 0, net.z)
}
