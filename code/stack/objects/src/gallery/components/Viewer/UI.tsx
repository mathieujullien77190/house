import type { RefObject } from 'react'
import { CLASSES } from './constants'

interface Props {
  host: RefObject<HTMLDivElement | null>
  size: string
  broken: boolean
}

const UI = ({ host, size, broken }: Props) => (
  <div className={CLASSES.frame}>
    <div ref={host} className={CLASSES.host} />
    {broken && <p className={CLASSES.broken}>Ce navigateur ne sait pas afficher la 3D.</p>}
    {size && <p className={CLASSES.size}>{size}</p>}
  </div>
)

export default UI
