export const TITLE = 'Projecteurs des caméras'
/** Relus toutes les 10 secondes. */
export const POLL_MS = 10_000
export const BOX_CLASS = 'mt-4 flex flex-col gap-2 rounded-xl border border-line bg-card p-3'
/** Le nom montré pour une caméra, et ce qui s'y ajoute quand elle ne répond pas. */
export const labelOf = (camera: string, reachable: boolean): string => `Caméra ${camera}${reachable ? '' : ' (injoignable)'}`
