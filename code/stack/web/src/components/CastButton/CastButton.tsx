import { MdCast, MdCastConnected } from 'react-icons/md'
import { BUTTON_CLASS, ICON_CASTING_CLASS, ICON_IDLE_CLASS, LABEL_START, LABEL_STOP } from './constants'
import type { CastButtonProps } from './types'

/** Le bouton de la télé, posé en haut à gauche de la vidéo : gris pour « Voir sur la télé », en couleur pendant la diffusion pour « Arrêter sur la télé ». */
const CastButton = ({ casting, busy, onToggle }: CastButtonProps) => {
  const label = casting ? LABEL_STOP : LABEL_START
  return (
    <button type="button" className={BUTTON_CLASS} aria-label={label} aria-pressed={casting} title={label} disabled={busy} onClick={onToggle}>
      {casting ? <MdCastConnected className={ICON_CASTING_CLASS} aria-hidden="true" /> : <MdCast className={ICON_IDLE_CLASS} aria-hidden="true" />}
    </button>
  )
}

export default CastButton
