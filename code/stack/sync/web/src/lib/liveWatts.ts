// La consommation « en direct » du haut de l'onglet Consommation : les puissances MESURÉES en ce moment (dernier relevé, un par minute) par les trois prises
// (baie réseau, frigo, chauffage de la volière) et par la pompe à chaleur (son entrée principale : l'unité qui porte tout le groupe extérieur), et leur somme.
import type { AcEnergy, HeatingEnergy, MachineEnergy, RackEnergy } from '@/types'

/** L'unité qui annonce la puissance du groupe extérieur entier (les autres n'annoncent que leur ventilateur). */
export const AC_MAIN_UNIT = 'chambre-matou'

export interface LiveTotal {
  id: string
  value: string
  label: string
}

const wattsText = (watts: number | null | undefined): string => (typeof watts === 'number' ? `${Math.round(watts).toLocaleString('fr-FR')} W` : '— W')

/** Les chiffres : baie, frigo (dès qu'il est mesuré), chauffage, pompe à chaleur, somme (une puissance inconnue s'écrit « — W » et compte pour 0). */
export const liveTotals = (rack: RackEnergy | null, heating: HeatingEnergy | null, ac: AcEnergy | null, fridge: MachineEnergy | null = null): LiveTotal[] => {
  const acWatts = ac?.units.find((unit) => unit.unit === AC_MAIN_UNIT)?.watts ?? null
  const known = [rack?.watts, fridge?.watts, heating?.watts, acWatts].filter((watts): watts is number => typeof watts === 'number')
  return [
    { id: 'rack', value: wattsText(rack?.watts), label: 'Baie réseau (prise)' },
    ...(fridge && fridge.since !== null ? [{ id: 'fridge', value: wattsText(fridge.watts), label: 'Frigo (prise)' }] : []),
    { id: 'heating', value: wattsText(heating?.watts), label: 'Chauffage volière (prise)' },
    { id: 'ac', value: wattsText(acWatts), label: 'Pompe à chaleur (entrée principale)' },
    { id: 'sum', value: wattsText(known.length > 0 ? known.reduce((sum, watts) => sum + watts, 0) : null), label: 'Total en direct' },
  ]
}
