export interface SignalBarsProps {
  /** Le signal en dBm ; null ou absent : barres grises. */
  dbm: number | null | undefined
  /** La bande (`5GHz`…), dans l'infobulle. */
  band?: string | null
}
