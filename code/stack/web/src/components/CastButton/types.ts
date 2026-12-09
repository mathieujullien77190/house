export interface CastButtonProps {
  /** La caméra est-elle sur la télé ? */
  casting: boolean
  /** Une demande est en route : le bouton ne répond plus. */
  busy: boolean
  /** Un clic : lance ou arrête. */
  onToggle: () => void
}
