import { YEAR_PRICE } from '@/components/EnergyTable/constants'
import type { AcEnergy, RackEnergy, CameraEnergy, EnergyNode, HeatingEnergy, LampEnergy, MachineEnergy } from '@/types'

const ENERGY_ROOT_LABEL = 'Consommation électrique (estimation)'
const CAMERAS_LABEL = 'Caméras'
const LAMPS_LABEL = 'Lampes Hue'
const HEATING_LABEL = 'Chauffage (prise volière)'
const FRIDGE_LABEL = 'Frigo (mesuré)'
const DESK_LABEL = 'Bureau (PC fixe, écrans, ESP32 ; mesuré)'
const TV_LABEL = 'Box TV + télé (estimées d’après l’allumage de la box)'
const WASHER_LABEL = 'Machine à laver (mesurée)'
const VMC_LABEL = 'VMC (estimée, non mesurée)'
/** La VMC n'a pas de prise : sa fiche donne 24,4 W en moyenne (22,8 W en petite vitesse, 87,2 W en grande vitesse). */
export const VMC_WATTS = 24.4
/** Les appareils sans prise ni mesure, estimés d'après leur fiche ou un usage supposé : puissance moyenne en continu (W). */
export const ESTIMATED_DEVICES = [
  { id: 'google-home', label: 'Google Home (estimé, non mesuré)', liveLabel: 'Google Home (estimé)', watts: 2 },
] as const
/** Ce que ces appareils consomment ensemble (W). */
export const ESTIMATED_DEVICES_WATTS: number = ESTIMATED_DEVICES.reduce((sum, device) => sum + device.watts, 0)
const MACHINE_LABEL = 'Mini PC (processeur seul)'
const AC_LABEL = 'Pompes à chaleur'
/** La baie réseau, mesurée par sa prise : elle contient le mini PC, les caméras (PoE des switchs) et le reste (switchs, box, pont Hue, reste du mini PC). */
const RACK_LABEL = 'Baie réseau (mesurée)'
const RACK_REST_LABEL = 'Reste (switchs, box, pont Hue, reste du mini PC)'
/** Ce que le compteur Linky voit de la puissance annoncée par les unités (0,77) : House Sync l'applique déjà à tout ce qu'il sert ; la page ne s'en sert que pour la colonne « coût estimé » de la table brute de l'onglet Base. */
export const AC_LINKY_RATIO = 0.77

/** Un appareil : ses chiffres viennent de l’API, pas d’une somme. */
const leafNode = (id: string, label: string, figures: Pick<EnergyNode, 'watts' | 'kwh' | 'cost' | 'on' | 'onSeconds' | 'onSince' | 'since'>): EnergyNode => ({ id, label, ...figures, lit: null, children: [] })

/** Les appareils allumés sur ceux dont l’état est connu (les feuilles sous le nœud) ; null si aucun n’est connu. */
const litOf = (children: EnergyNode[]): EnergyNode['lit'] => {
  const known = children.flatMap((child) => (child.children.length > 0 ? (child.lit ? [child.lit] : []) : child.on === null ? [] : [{ on: child.on ? 1 : 0, total: 1 }]))
  return known.length === 0
    ? null
    : {
        on: known.reduce((sum, k) => sum + k.on, 0),
        total: known.reduce((sum, k) => sum + k.total, 0),
      }
}

/** Un nœud qui en regroupe d’autres : puissance, énergie et coût sont les sommes de ses enfants (une puissance inconnue compte pour 0) ; pas de somme des durées (elle n’aurait pas de sens), seulement le nombre d’appareils allumés. */
export const sumNode = (id: string, label: string, children: EnergyNode[]): EnergyNode => ({
  id,
  label,
  watts: children.reduce((sum, child) => sum + (child.watts ?? 0), 0),
  kwh: children.reduce((sum, child) => sum + child.kwh, 0),
  cost: children.reduce((sum, child) => sum + child.cost, 0),
  on: null,
  onSeconds: null,
  onSince: null,
  lit: litOf(children),
  children,
})

/** L’arbre de la consommation : racine (tout), puis caméras, lampes Hue, mini PC, chauffage et pompes à chaleur, puis chaque appareil ; null si aucune source ne répond. Une source absente n’a pas de branche. */
export const buildEnergyTree = (cameras: CameraEnergy | null, lamps: LampEnergy | null, machine: MachineEnergy | null, heating: HeatingEnergy | null = null, ac: AcEnergy | null = null, rack: RackEnergy | null = null, fridge: MachineEnergy | null = null, desk: MachineEnergy | null = null, washer: MachineEnergy | null = null, tv: MachineEnergy | null = null, now: number = Date.now()): EnergyNode | null => {
  const groups: EnergyNode[] = []
  const machineNode = machine ? leafNode('machine', MACHINE_LABEL, machine) : null
  const camerasNode = cameras
    ? sumNode(
        'cameras',
        CAMERAS_LABEL,
        cameras.cameras.map((c) => leafNode(`camera:${c.camera}`, c.camera, c)),
      )
    : null
  const inside = [machineNode, camerasNode].filter((node): node is EnergyNode => node !== null)
  if (rack && rack.since !== null) {
    // La baie mesurée contient le mini PC et les caméras : ils y sont rangés, suivis du reste (la mesure moins eux). Le reste n'existe que depuis la mesure :
    // son énergie et son coût sont ceux de la baie moins ceux du mini PC et des caméras sur la même période (`inside`), jamais sous zéro.
    const rest = leafNode('rack-rest', RACK_REST_LABEL, {
      watts: rack.watts === null ? null : Math.max(0, rack.watts - inside.reduce((sum, node) => sum + (node.watts ?? 0), 0)),
      kwh: Math.max(0, rack.kwh - (rack.inside?.kwh ?? 0)),
      cost: Math.max(0, rack.cost - (rack.inside?.cost ?? 0)),
      on: rack.on,
      onSeconds: rack.onSeconds,
      onSince: rack.onSince,
    })
    groups.push(sumNode('rack', RACK_LABEL, [...inside, rest]))
  } else {
    groups.push(...inside.slice().reverse())
  }
  if (lamps) {
    const leaves = lamps.lamps.map((l) => leafNode(`lamp:${l.lamp}`, l.lamp, { ...l, since: lamps.since }))
    groups.push({
      ...sumNode('lamps', LAMPS_LABEL, leaves),
      since: lamps.since,
    })
  }
  if (fridge && fridge.since !== null) groups.push(leafNode('fridge', FRIDGE_LABEL, fridge))
  if (desk) groups.push(leafNode('desk', DESK_LABEL, desk))
  if (washer) groups.push(leafNode('washer', WASHER_LABEL, washer))
  if (tv) groups.push(leafNode('tv', TV_LABEL, tv))
  if (heating) groups.push(leafNode('heating', HEATING_LABEL, heating))
  if (ac) {
    // Une seule ligne : les unités partagent un groupe extérieur, leur détail (une unité porte tout le groupe, les autres leur ventilateur) n'a pas de sens par pièce.
    // Puissance, énergie et coût : la somme des unités ; allumée : dès qu'une unité l'est ; temps allumé : celui de l'unité restée le plus longtemps en marche.
    const known = ac.units.filter((u) => u.on !== null)
    const timed = ac.units.flatMap((u) => (u.onSeconds === null ? [] : [{ onSeconds: u.onSeconds, onSince: u.onSince }]))
    const longest = timed.reduce<(typeof timed)[number] | null>((best, u) => (best === null || u.onSeconds > best.onSeconds ? u : best), null)
    const cost = ac.units.reduce((sum, u) => sum + u.cost, 0)
    groups.push(
      leafNode('ac', AC_LABEL, {
        watts: ac.units.some((u) => u.watts !== null) ? ac.units.reduce((sum, u) => sum + (u.watts ?? 0), 0) : null,
        kwh: ac.units.reduce((sum, u) => sum + u.kwh, 0),
        cost,
        on: known.length === 0 ? null : known.some((u) => u.on),
        onSeconds: longest?.onSeconds ?? null,
        onSince: longest?.onSince ?? null,
        since: ac.since,
      }),
    )
  }
  // La VMC (sans prise) : sa puissance de fiche, comptée depuis le plus ancien suivi connu ; elle n'existe que si une autre source répond.
  if (groups.length > 0) {
    const starts = [fridge?.since, desk?.since, washer?.since, lamps?.since].filter((start): start is string => typeof start === 'string')
    const first = starts.length > 0 ? Math.min(...starts.map((start) => Date.parse(start))) : null
    const kwh = first === null ? 0 : ((VMC_WATTS / 1000) * Math.max(0, now - first)) / 3_600_000
    groups.push(
      leafNode('vmc', VMC_LABEL, {
        watts: VMC_WATTS,
        kwh,
        cost: kwh * YEAR_PRICE,
        on: null,
        onSeconds: null,
        onSince: null,
      }),
    )
    // Les autres appareils estimés (télé, Chromecast, Google Home) : même principe que la VMC.
    for (const device of ESTIMATED_DEVICES) {
      const deviceKwh = first === null ? 0 : ((device.watts / 1000) * Math.max(0, now - first)) / 3_600_000
      groups.push(leafNode(device.id, device.label, { watts: device.watts, kwh: deviceKwh, cost: deviceKwh * YEAR_PRICE, on: null, onSeconds: null, onSince: null }))
    }
  }
  return groups.length > 0 ? sumNode('root', ENERGY_ROOT_LABEL, groups) : null
}
