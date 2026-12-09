const metres = (value: number): string => value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** La taille d'un objet : sa largeur, sa profondeur et sa hauteur (m). */
export const sizeText = (width: number, height: number, depth: number): string => `Largeur ${metres(width)} m · Profondeur ${metres(depth)} m · Hauteur ${metres(height)} m`
