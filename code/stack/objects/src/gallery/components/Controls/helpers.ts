/** La part remplie d'un curseur, de 0 à 1 (la barre des curseurs de la maison la lit dans `--p`). */
export const fill = (value: number, min: number, max: number): number => (value - min) / (max - min)

export const shownValue = (value: number): string => value.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
