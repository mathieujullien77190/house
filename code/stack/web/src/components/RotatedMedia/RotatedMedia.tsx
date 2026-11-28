import { FRAME_CLASS, STRAIGHT_CLASS, TURNED_CLASS } from './constants'
import type { RotatedMediaProps } from './types'

/**
 * Un média en 16/9 tourné d'un quart de tour dans le sens horaire (une caméra posée de côté) : le cadre devient un 9/16, la vidéo y est couchée.
 * Avec `straight` (un média déjà en portrait), le cadre est en 9/16 et rien n'est tourné. Sans l'un ni l'autre, le média est rendu tel quel.
 */
const RotatedMedia = ({ turned, straight = false, children, overlay }: RotatedMediaProps) => {
  if (straight) {
    return (
      <div className={STRAIGHT_CLASS} data-straight-frame>
        {children}
        {overlay}
      </div>
    )
  }
  if (!turned) return <>{children}</>
  return (
    <div className={FRAME_CLASS} data-rotated-frame>
      <div className={TURNED_CLASS}>{children}</div>
      {overlay}
    </div>
  )
}

export default RotatedMedia
