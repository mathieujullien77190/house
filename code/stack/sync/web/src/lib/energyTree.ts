import { formatDuration } from '@/lib/format'
import type { AcEnergy, CameraEnergy, EnergyNode, HeatingEnergy, LampEnergy, MachineEnergy } from '@/types'

const ENERGY_ROOT_LABEL = 'Consommation électrique (estimation)'
const CAMERAS_LABEL = 'Caméras'
const LAMPS_LABEL = 'Lampes Hue'
const HEATING_LABEL = 'Chauffage (prise volière)'
const MACHINE_LABEL = 'Mini PC (processeur seul)'
const AC_LABEL = 'Pompes à chaleur'
/** L'unité dont le module donne la puissance du groupe extérieur entier (les autres ne donnent que leur ventilateur intérieur). */
const AC_OUTDOOR_UNIT = 'chambre-matou'
const AC_OUTDOOR_SUFFIX = ' + groupe extérieur'
const AC_FAN_SUFFIX = ' (ventilateur)'
/** Ce que le compteur Linky voit de la puissance annoncée par les unités : mesuré trois fois le 7 décembre 2026 (0,78, 0,78 et 0,76). La base garde la valeur brute ; ce rapport ne sert qu'au « coût estimé » affiché. */
export const AC_LINKY_RATIO = 0.77

/** Un appareil : ses chiffres viennent de l’API, pas d’une somme. */
const leafNode = (id: string, label: string, figures: Pick<EnergyNode, 'watts' | 'kwh' | 'cost' | 'on' | 'onSeconds' | 'onSince'>): EnergyNode => ({ id, label, ...figures, lit: null, children: [] })

/** Les appareils allumés sur ceux dont l’état est connu (les feuilles sous le nœud) ; null si aucun n’est connu. */
const litOf = (children: EnergyNode[]): EnergyNode['lit'] => {
  const known = children.flatMap((child) => (child.children.length > 0 ? (child.lit ? [child.lit] : []) : child.on === null ? [] : [{ on: child.on ? 1 : 0, total: 1 }]))
  return known.length === 0 ? null : { on: known.reduce((sum, k) => sum + k.on, 0), total: known.reduce((sum, k) => sum + k.total, 0) }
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
export const buildEnergyTree = (cameras: CameraEnergy | null, lamps: LampEnergy | null, machine: MachineEnergy | null, heating: HeatingEnergy | null = null, ac: AcEnergy | null = null): EnergyNode | null => {
  const groups: EnergyNode[] = []
  if (cameras) {
    const leaves = cameras.cameras.map((c) => leafNode(`camera:${c.camera}`, c.camera, c))
    groups.push(sumNode('cameras', CAMERAS_LABEL, leaves))
  }
  if (lamps) {
    const leaves = lamps.lamps.map((l) => leafNode(`lamp:${l.lamp}`, l.lamp, l))
    groups.push(sumNode('lamps', LAMPS_LABEL, leaves))
  }
  if (machine) groups.push(leafNode('machine', MACHINE_LABEL, machine))
  if (heating) groups.push(leafNode('heating', HEATING_LABEL, heating))
  if (ac) {
    const leaves = ac.units.map((u) => ({ ...leafNode(`ac:${u.unit}`, `${u.name}${u.unit === AC_OUTDOOR_UNIT ? AC_OUTDOOR_SUFFIX : AC_FAN_SUFFIX}`, u), estimatedCost: u.cost * AC_LINKY_RATIO }))
    const group = sumNode('ac', AC_LABEL, leaves)
    groups.push({ ...group, estimatedCost: group.cost * AC_LINKY_RATIO })
  }
  return groups.length > 0 ? sumNode('root', ENERGY_ROOT_LABEL, groups) : null
}

const wattsText = (watts: number | null): string => (watts === null ? '— W' : `${watts.toFixed(1).replace('.', ',')} W`)
const kwhText = (kwh: number): string => `${kwh.toFixed(3).replace('.', ',')} kWh`
const euroText = (euros: number): string => `${euros.toFixed(2).replace('.', ',')} €`

/** Le coût d’un nœud ; pour les pompes à chaleur, les deux : « 0,40 € brut · 0,31 € estimé ». */
const costText = (node: EnergyNode): string => (node.estimatedCost === undefined ? euroText(node.cost) : `${euroText(node.cost)} brut · ${euroText(node.estimatedCost)} estimé`)

/** Les trois chiffres d’un nœud : puissance actuelle, énergie depuis le début, coût. */
export const energyFigures = (node: EnergyNode): string => `${wattsText(node.watts)} · ${kwhText(node.kwh)} · ${costText(node)}`

/** Le quatrième chiffre d’un appareil : « allumé 3 j 04 h 12 » ; « allumé — » tant que son temps n’a jamais été relevé. */
export const onTimeText = (node: EnergyNode): string => `allumé ${node.onSeconds === null ? '—' : formatDuration(node.onSeconds)}`

/** L’infobulle du temps allumé : depuis quand il est suivi (« depuis le 2 déc. 2026 ») ; vide si on ne le sait pas. */
export const onSinceTitle = (node: EnergyNode): string | undefined =>
  node.onSince === null ? undefined : `depuis le ${new Date(node.onSince).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/Paris' })}`

/** Pour un groupe : « 6 / 8 allumés » (les appareils dont l’état est connu) ; vide si aucun ne l’est. */
export const litText = (node: EnergyNode): string => (node.lit ? `${node.lit.on} / ${node.lit.total} allumés` : '')

/** Ce que montre un groupe replié : les trois chiffres, puis le nombre d’appareils allumés s’il est connu. */
export const groupFigures = (node: EnergyNode): string => [energyFigures(node), litText(node)].filter((part) => part !== '').join(' · ')
