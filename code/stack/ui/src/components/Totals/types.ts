export interface Total {
  id: string
  /** Le chiffre, déjà mis en forme (« 49.2 Mo »). */
  value: string
  label: string
  /** Une ligne plus petite sous le chiffre (« ≈ 974 VA ») ; absente : rien. */
  secondary?: string
  /** Une estimation, pas une mesure : la carte a son bandeau orange au lieu de bleu. */
  estimated?: boolean
}

export interface TotalsProps {
  totals: Total[]
}
