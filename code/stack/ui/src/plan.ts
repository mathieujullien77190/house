// L'ampoule du plan de la maison, en données simples : la WebApp la dessine, ce paquet ne fait que la nommer.

/** Une ampoule posée sur le plan. */
export interface PlanLamp {
  id: string
  name: string
  x: number
  y: number
  on: boolean
  /** La lampe répond au pont ; sinon l'ampoule est montrée éteinte, contour rouge pâle. */
  reachable: boolean
  /** La luminosité (1 à 254) : l'ampoule allumée est d'autant plus pâle qu'elle est basse, et son nom dit le pourcentage. Absente : plein. */
  brightness?: number | null
  /** Une lampe de l'intérieur : la carte des caméras ne la montre que toit caché. */
  indoor?: boolean
  /** Une lampe pas encore placée : elle attend dans la zone « À placer » et ne se voit qu'en mode modification. */
  waiting?: boolean
  /** La couleur actuelle de l'ampoule en #rrggbb (à pleine luminosité) : l'icône s'affiche dans cette couleur quand elle est allumée ; null : la couleur par défaut. */
  color?: string | null
}
