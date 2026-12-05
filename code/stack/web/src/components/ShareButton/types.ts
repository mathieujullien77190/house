export interface ShareButtonProps {
  /** Chemin du service clips du clip à partager (/clips/id/h264). */
  path: string
  /** Nom du fichier partagé, sans extension. */
  name: string
  /** Titre du partage (le message que l'application choisie affiche). */
  title: string
  /** Carré de 32 px, comme les autres boutons posés sur la vidéo. */
  compact?: boolean
}
