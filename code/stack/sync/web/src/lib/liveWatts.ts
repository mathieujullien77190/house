// La consommation « en direct » du haut de l'onglet Consommation : les puissances MESURÉES en ce moment (dernier relevé, un par minute) par les trois prises
// (baie réseau, frigo, chauffage de la volière) et par la pompe à chaleur (son entrée principale : l'unité qui porte tout le groupe extérieur), et leur somme.
import { ESTIMATED_DEVICES_WATTS, VMC_WATTS } from './energyTree'
import type { AcEnergy, HeatingEnergy, LampEnergy, MachineEnergy, RackEnergy } from '@/types'

/** L'unité qui annonce la puissance du groupe extérieur entier (les autres n'annoncent que leur ventilateur). */
export const AC_MAIN_UNIT = 'chambre-matou'

/** Le facteur de puissance de la maison (W ÷ VA) : 1069 W mesurés pour 1316 VA au compteur Linky le 11 décembre 2026 (0,81). Sert à l'équivalent en VA du total en direct. */
export const HOUSE_POWER_FACTOR = 0.81

export interface LiveTotal {
  id: string
  value: string
  label: string
  /** Une ligne plus petite sous le chiffre (l'équivalent VA du total). */
  secondary?: string
  /** Une estimation, pas une mesure : le bandeau de la carte est orange. */
  estimated?: boolean
}

const wattsText = (watts: number | null | undefined): string => (typeof watts === 'number' ? `${Math.round(watts).toLocaleString('fr-FR')} W` : '— W')
const vaText = (watts: number): string => `${Math.round(watts / HOUSE_POWER_FACTOR).toLocaleString('fr-FR')} VA`

/** Les chiffres : baie, frigo (dès qu'il est mesuré), chauffage, pompe à chaleur, somme (une puissance inconnue s'écrit « — W » et compte pour 0). */
export const liveTotals = (rack: RackEnergy | null, heating: HeatingEnergy | null, ac: AcEnergy | null, fridge: MachineEnergy | null = null, desk: MachineEnergy | null = null, washer: MachineEnergy | null = null, lamps: LampEnergy | null = null, tv: MachineEnergy | null = null): LiveTotal[] => {
  const acWatts = ac?.units.find((unit) => unit.unit === AC_MAIN_UNIT)?.watts ?? null
  // Les lampes Hue : une puissance estimée (modèle et luminosité), pas une mesure ; leur part est déjà retirée de la prise du bureau.
  const lampsWatts = lamps ? lamps.lamps.reduce((sum, lamp) => sum + (lamp.watts ?? 0), 0) : null
  const known = [rack?.watts, fridge?.watts, desk?.watts, washer?.watts, tv?.watts, lampsWatts, VMC_WATTS, ESTIMATED_DEVICES_WATTS, heating?.watts, acWatts].filter((watts): watts is number => typeof watts === 'number')
  const total = known.reduce((sum, watts) => sum + watts, 0)
  return [
    { id: 'rack', value: wattsText(rack?.watts), label: 'Baie réseau (prise)' },
    ...(fridge && fridge.since !== null ? [{ id: 'fridge', value: wattsText(fridge.watts), label: 'Frigo (prise)' }] : []),
    ...(desk ? [{ id: 'desk', value: wattsText(desk.watts), label: 'Bureau (prise)' }] : []),
    ...(washer ? [{ id: 'washer', value: wattsText(washer.watts), label: 'Machine à laver (prise)' }] : []),
    ...(lamps ? [{ id: 'lamps', value: wattsText(lampsWatts), label: 'Lampes Hue (estimé)', estimated: true }] : []),
    ...(tv ? [{ id: 'tv', value: wattsText(tv.watts), label: 'Box TV + télé (estimé, 1 W en veille)', estimated: true }] : []),
    { id: 'estimated', value: wattsText(VMC_WATTS + ESTIMATED_DEVICES_WATTS), label: 'VMC, Google Home (estimé)', estimated: true },
    { id: 'heating', value: wattsText(heating?.watts), label: 'Chauffage volière (prise)' },
    { id: 'ac', value: wattsText(acWatts), label: 'Pompe à chaleur (entrée principale)' },
    { id: 'sum', value: wattsText(total), secondary: `≈ ${vaText(total)}`, label: 'Total en direct (en VA : ÷ 0,81, comparable au Linky)' },
  ]
}
