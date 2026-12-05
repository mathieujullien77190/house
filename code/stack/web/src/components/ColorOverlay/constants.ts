/** L'heure du jour (heure locale) dont l'image sert de palette : midi passé, la lumière est la plus franche. */
export const REFERENCE_HOUR = 12
export const REFERENCE_MINUTE = 30
export const COLOR_TITLE = 'Couleurs (essai) : la nuit, reprend les teintes d’une image de jour'
/** Pose les teintes et la saturation de l'image de jour sur la luminosité du direct (`mix-blend-mode: color`). */
export const OVERLAY_CLASS = 'pointer-events-none absolute inset-0 size-full object-contain mix-blend-color saturate-150'
/** La goutte du bouton « Couleurs » : vide au repos, remplie d'orange quand la colorisation est active. */
export const DROP_ICON_CLASS = 'size-[1.1em] text-[#f97316]'
export const DROP_ICON_ON_CLASS = 'size-[1.1em] fill-[#f97316] text-[#f97316]'
