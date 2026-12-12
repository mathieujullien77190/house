import type { ClaudeClip } from './lib/claudeClipsStore.ts'

/** Les lignes de la base de House Sync, telles que l'API les lit. */

export interface EventRow {
  id: string
  camera: string
  label: string
  started_at: number
  ended_at: number | null
  clip_path: string | null
  clip_started_at: number | null
  /** La copie légère du clip (H.264, 720p), absente tant que l'enregistreur ne l'a pas faite. */
  clip_web_path: string | null
  /** Le son du clip (AAC), à part de la vidéo ; null sans son (caméra sans micro, clip d'avant, pas encore copié). */
  clip_audio_path: string | null
  clip_shapes_path: string | null
  /** Paysage ou portrait (caméra posée de côté) : celui qu'avait la caméra au début de l'événement ; null pour une base d'avant. */
  orientation: string | null
  /** L'instant où l'enregistreur a calculé l'étiquette (pluie, feuillage), recopié par House Sync ; null avant le calcul, et pour les événements d'avant le 1er déc 2026 (ou absent d'une base d'avant). */
  labelled_at?: number | null
}

type Orientation = 'landscape' | 'portrait' | 'upright'

/** Le mode pluie d'une caméra (réglé dans House Sync) : éteint, pluie ou pluie forte. */
type RainMode = 'off' | 'rain' | 'heavy' | 'fog' | 'wind'

export interface CameraRow {
  camera: string
  url: string
  /** Paysage (le direct tel quel) ou portrait (caméra posée de côté : l'image est tournée d'un quart de tour horaire) ; réglé dans House Sync. */
  orientation?: Orientation
  /** Le niveau de pluie qui s'applique à la caméra (le mode pluie réglé dans House Sync et la météo) : pluie ou pluie forte, la détection est coupée et une image est gardée toutes les 5 s ; la WebApp montre le symbole. */
  rain?: RainMode
  /** 1 quand la recherche des yeux tourne sur la caméra (réglage allumé de House Sync, la nuit) : la WebApp montre un œil ; 0 sinon. */
  eyes?: number
  /** Vrai quand la détection de mouvement tourne vraiment sur la caméra : clips gardés maintenant selon ses réglages (House Sync), ni pluie, ni brouillard, ni vent, et pas de pause pour le zoom optique. */
  motion?: boolean
  /** Vrai quand un mouvement est en cours maintenant (la caméra du salon seulement : House Sync range 2 dans `settings.motion_now`). */
  moving?: boolean
}

/** Un événement tel que l'API le renvoie : le chemin du clip devient une adresse de service. */
export interface EventDto {
  id: string
  camera: string
  label: string
  started_at: number
  ended_at: number | null
  /** L'original (H.265, 4K), que tous les navigateurs ne savent pas lire. */
  clip: string | null
  /** La copie légère (H.264, 720p), lisible partout ; null si elle n'existe pas (clip ancien ou pas encore fait). */
  clip_h264: string | null
  /** Le son du clip (AAC, à part de la vidéo), joué avec elle ; null s'il n'y en a pas. */
  clip_audio: string | null
  clip_shapes: string | null
  /** Secondes depuis 1970 : le début réel du clip (il précède l'événement), ou null. */
  clip_started_at: number | null
  /** Sauvegardé : House Sync ne l'efface jamais (les autres le sont après la durée de garde). */
  saved: boolean
  /** La note du clip (« renard »), posée depuis la Home ; vide s'il n'y en a pas. */
  note: string
  /** Le nom du clip sauvegardé (« chat noir et blanc »), que l'utilisateur change et que Claude propose ; vide s'il n'y en a pas encore. */
  name: string
  /** Le clip a été lu (ouvert dans la WebApp, sur n'importe quel appareil). */
  read: boolean
  /** Repéré par le Claude du mini PC (une personne ou un animal), avec sa note et la décision de l'utilisateur ; null sinon. */
  claude: ClaudeClip | null
  /** Paysage ou portrait (caméra posée de côté) au début de l'événement : en portrait, la vidéo se lit tournée d'un quart de tour horaire. */
  orientation: Orientation
  /**
   * L'étiquette est calculée (pluie, feuillage ou mouvement, 1 à 2 min après la fin) : `label` ne changera plus. Faux avant, et pour les événements
   * d'avant le 1er déc 2026. Le scan par Claude n'attend que cela pour regarder un clip (jamais un orange qui deviendrait bleu ou vert).
   */
  labelled: boolean
  /**
   * Le scan de Claude a regardé le clip (personne, animal, rien ou doute ; document `claude-checked`), ou l'a repéré ; faux pour un clip qu'il dit vide (House Sync va le
   * supprimer), pas encore regardé, ou qu'il ne regardera jamais. La WebApp ne montre un clip qu'une fois regardé (`web/src/lib/clipShown.ts`).
   */
  checked: boolean
}
