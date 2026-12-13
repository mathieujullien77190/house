/** Ce que renvoient les services de House API. */

/**
 * Paysage (le direct tel quel), portrait (caméra posée de côté : l'image est tournée d'un quart de tour horaire pour être droite) ou portrait droit (`upright` : caméra tournée dans
 * ses propres réglages, son flux est déjà en portrait : cadre en portrait, image non tournée). Réglé dans House Sync.
 */
export type Orientation = 'landscape' | 'portrait' | 'upright'

/** Un repère posé sur l'image d'une caméra : une icône de caméra qui ouvre la caméra `target` ; sa place en parts de l'image (x de 0 à gauche à 1 à droite, y de 0 en haut à 1 en bas). */
export interface CameraMarker {
  target: string
  x: number
  y: number
}

/** Le mode pluie d'une caméra (réglé dans House Sync) : éteint, pluie ou pluie forte. */
export type RainMode = 'off' | 'rain' | 'heavy' | 'fog' | 'wind'

export interface CameraRow {
  camera: string
  url: string
  orientation: Orientation
  /** Le niveau de pluie qui s'applique à la caméra (le mode pluie de House Sync et la météo). */
  rain?: RainMode
  /** 1 quand la recherche des yeux tourne sur la caméra. */
  eyes?: number
  /** Vrai quand la détection de mouvement tourne vraiment sur la caméra (réglages de House Sync, ni pluie, ni brouillard, ni vent, pas de pause pour le zoom). */
  motion?: boolean
  /** Un mouvement est en cours maintenant (la caméra du salon seulement) : la vidéo montre « Mouvement détecté ». */
  moving?: boolean
}

/** La catégorie de ce que Claude a vu : humain, oiseau, chat, autre animal, autre (inhabituel). Un ancien « animal » est déjà relu chat ou oiseau par House API. */
export type ClaudeKind = 'person' | 'bird' | 'cat' | 'animal' | 'other'

/** Ce que le Claude du mini PC a vu dans un clip (`remote/scan/`), et l'ancien jugement de l'utilisateur (garder, jeter : plus écrit, null pour tous les nouveaux). */
interface ClaudeSighting {
  kind: ClaudeKind
  note: string
  model: string
  at: number
  decision: 'keep' | 'drop' | null
}

export interface EventRow {
  id: string
  camera: string
  label: string
  /** Secondes depuis 1970 (horodatage de l'enregistreur). */
  started_at: number
  ended_at: number | null
  /** Chemin du service clips, ou null si le clip n'a pas été copié. */
  clip: string | null
  /** La copie légère du clip (H.264, 720p, lisible partout), ou null si elle n'existe pas encore. */
  clip_h264: string | null
  /** Le son du clip (AAC, à part de la vidéo), joué avec elle ; null s'il n'y en a pas. */
  clip_audio: string | null
  /** Les contours du mouvement du clip (JSON), ou null pour un clip fait avant leur ajout. */
  clip_shapes: string | null
  /** Secondes depuis 1970 : le début réel du clip (il précède l'événement), ou null (anciens clips). */
  clip_started_at: number | null
  /** Sauvegardé : jamais effacé par le ménage (les autres clips le sont après la durée de garde réglée dans House Sync). */
  saved: boolean
  /** La note du clip (« renard »), posée depuis la Home ; vide s'il n'y en a pas. */
  note: string
  /** Le nom du clip sauvegardé (« chat noir et blanc »), proposé par Claude et modifiable ; vide ou absent tant qu'il n'y en a pas. */
  name?: string
  /** Le clip a été lu, sur n'importe quel appareil (gardé par l'API). */
  read?: boolean
  /** Repéré par le Claude du mini PC (sa catégorie), sa note et la décision de l'utilisateur ; null ou absent sinon. */
  claude?: ClaudeSighting | null
  /** L'étiquette est calculée par l'enregistreur (pluie, feuillage ou mouvement) : `label` ne changera plus. */
  labelled?: boolean
  /** Le scan de Claude a regardé le clip (quoi qu'il y ait vu) ou l'a repéré ; faux pour un clip qu'il dit vide (il va être supprimé). Règle d'affichage : `lib/clipShown.ts`. */
  checked?: boolean
  /** L'orientation qu'avait la caméra au début de l'événement : un clip pris avant que la caméra soit tournée reste en paysage. */
  orientation: Orientation
}

/** L'alimentation d'une caméra, lue sur le switch (service poe). */
export interface CameraPower {
  camera: string
  port: number
  /** Le PoE du port est activé. */
  on: boolean
  /** Le switch alimente bien la caméra. */
  powered: boolean
  watts: number
  /** go2rtc reçoit son flux : elle a fini de démarrer. */
  streaming: boolean
}

/** Le zoom optique d'une caméra à objectif motorisé : sa position et sa plage (`GET /cameras/<nom>/zoom`). */
export interface CameraZoom {
  pos: number
  min: number
  max: number
}

export type TabId = 'home' | 'cameras' | 'lights' | 'shutters' | 'ac' | 'plug' | 'box' | 'guest' | 'automations' | 'alarms'

/** Un appareil connecté (ou connu) de la Freebox. */
export interface BoxDevice {
  /** Bail DHCP statique (IP réservée), dynamique, ou null si la box n'a pas rendu la liste des baux. */
  staticLease: boolean | null
  /** Vrai : l'appareil fait partie de la maison ; faux : c'est un invité ; absent : la liste de la maison n'est pas encore prise. */
  home?: boolean
  name: string
  ip: string | null
  mac: string
  active: boolean
  type: string | null
  vendor: string | null
  /** Le signal WiFi en dBm mesuré par la box (stations de son WiFi) ; null ou absent : câblé, hors ligne, ou stations illisibles. */
  signal?: number | null
  /** La bande du point d'accès (`2.4GHz`, `5GHz`…), null sans signal. */
  band?: string | null
}

/** L'état de la Freebox tel que House API le rend (`GET /box`) : débits en octets par seconde, `uptime` en secondes. */
export interface BoxState {
  configured: boolean
  reachable: boolean
  model: string | null
  firmware: string | null
  uptime: number | null
  connection: { state: string | null; type: string | null; ipv4: string | null; rateDown: number | null; rateUp: number | null } | null
  wifi: { enabled: boolean } | null
  devices: BoxDevice[]
  /** La liste des stations WiFi (les signaux) : lue, refusée faute de droit de l'application, ou illisible ; null sans box configurée. */
  signalAccess?: 'ok' | 'denied' | 'error' | null
}

/** Une connexion ou déconnexion d'un invité de la box (`GET /box/guests`). */
interface BoxConnection {
  /** Secondes depuis 1970. */
  at: number
  event: 'connect' | 'disconnect'
  mac: string
  name: string
  ip: string | null
  type: string | null
  vendor: string | null
}

/** Un invité de la box : tout appareil hors de la maison, vu connecté au moins une fois. `excluded` : exclu du WiFi (null si la box n'a pas répondu). */
export interface BoxGuest {
  mac: string
  name: string
  ip: string | null
  type: string | null
  vendor: string | null
  /** Secondes depuis 1970. */
  firstSeen: number
  lastSeen: number
  active: boolean
  excluded: boolean | null
}

/** Les invités de la box (`GET /box/guests`) : filtrage MAC du WiFi (`disabled`, `blacklist`, `whitelist`), invités et dernières connexions. */
export interface BoxGuests {
  filterState: string | null
  guests: BoxGuest[]
  events: BoxConnection[]
}

/** Le WiFi invité de la box (`GET /box/guest-wifi`), lu à la demande. */
export interface GuestWifi {
  ssid: string | null
  password: string
  description: string | null
  maxUses: number | null
  users: number
}

export type AcMode = 'heat' | 'cool' | 'dry' | 'fan' | 'auto'

/** Une climatisation Mitsubishi, telle que House API la décrit (les champs sont vides quand le module ne répond pas : `reachable` faux). */
export interface AcUnit {
  id: string
  name: string
  reachable: boolean
  power: boolean
  mode: AcMode | null
  /** La consigne en °C. */
  targetTemp: number | null
  /** La température de la pièce en °C, lue par l'unité. */
  roomTemp: number | null
  /** La température du dehors en °C, mesurée par le groupe extérieur ; null ou absente : pas donnée. */
  outsideTemp?: number | null
  /** 'auto', 'quiet' ou '1' à '4'. */
  fan: string | null
  /** L'ailette : 'auto', '1' (haut) à '5' (bas) ou 'swing' (balayage). */
  vane: string | null
  /** L'ailette gauche / droite : left, left-center, center, right-center, right ou swing ; null si l'unité ne la donne pas. */
  wideVane: string | null
  /** Le signal WiFi du module en dBm, null inconnu. */
  rssi?: number | null
}

/** Ce qu'on change d'une climatisation : seuls les champs donnés bougent. */
export interface AcPatch {
  on?: boolean
  mode?: AcMode
  /** La consigne en °C, par pas de 0,5. */
  temperature?: number
  fan?: string
  vane?: string
  wideVane?: string
}

/** La prise connectée (TP-Link Kasa), telle que House API la décrit. */
/** La mesure de la prise du bureau (PC fixe, écrans, ESP32). */
export interface DeskState {
  watts: number
  on: boolean
  rssi: number
}

/** La mesure de la prise du frigo. */
export interface FridgeState {
  watts: number
  on: boolean
  rssi: number
}

export interface PlugState {
  alias: string
  model: string
  on: boolean
  /** Signal WiFi en dBm. */
  rssi: number
  /** Secondes depuis l'allumage, 0 éteinte. */
  onTime: number
  /** Secondes avant que le minuteur de la prise ne l'éteigne, null sans minuteur. */
  timerSeconds: number | null
  /** L'option « éteindre si le détecteur intérieur voit un mouvement » est armée. */
  offOnMotion: boolean
}

/** Le projecteur (lumière blanche) d'une caméra (GET /spotlights) ; `on` null : la caméra ne répond pas. */
export interface Spotlight {
  camera: string
  on: boolean | null
}

/** Les réglages du chauffage automatique de la prise et l'état de la règle, tels que House API les décrit (GET /plug/heating). */
export interface HeatingStatus {
  enabled: boolean
  thresholdC: number
  minutes: number
  cooldownMinutes: number
  /** La protection : un mouvement du détecteur intérieur éteint le chauffage. */
  motionGuard: boolean
  /** Le mode bêta « maintien » : chauffes courtes et rapprochées pour tenir le seuil (la durée et le délai réglés ne servent pas). Absent d'une ancienne API. */
  beta?: boolean
  lastActivationAt: number | null
  nextAllowedAt: number | null
  /** La température de la volière, null si inconnue. */
  temperature: number | null
  night: boolean
  cold: boolean
}

/** Ce que PUT /plug/heating accepte (tout est facultatif). */
export type HeatingSettingsBody = Partial<
  Pick<HeatingStatus, 'enabled' | 'thresholdC' | 'minutes' | 'cooldownMinutes' | 'motionGuard' | 'beta'>
>

/** Les trois ordres d'un volet roulant (le Somfy RTS ne rend aucune position). */
export type ShutterCommand = 'up' | 'down' | 'stop'

/** Un volet roulant et son dernier ordre (GET /shutters). */
export interface ShutterInfo {
  id: string
  name: string
  lastCommand: ShutterCommand | null
  /** Secondes depuis 1970. */
  lastAt: number | null
  /** L'action automatique : null si le volet n'en a pas, sinon ses deux options (ouvrir au lever du soleil, fermer à son coucher), activées ou non. */
  auto: ShutterAuto | null
  /** Le temps (secondes) que le volet met à se fermer en entier ; null : pas de « Fermer à moitié » pour lui. */
  closeSeconds?: number | null
  /** « Fermer à moitié » est en cours (ouvrir à fond, puis fermer à moitié). */
  halfRunning?: boolean
}

/** Les deux options de l'action automatique d'un volet. */
export interface ShutterAuto {
  open: boolean
  close: boolean
}

/** Les volets ; `mock` : simulation, aucun ordre radio n'est envoyé. */
export interface ShuttersState {
  mock: boolean
  shutters: ShutterInfo[]
}

/** Une lampe du pont Hue. */
export interface HueLight {
  id: string
  name: string
  on: boolean
  bri: number | null
  reachable: boolean
  /** La couleur actuelle de la lampe en #rrggbb (à pleine luminosité) ; null pour une lampe qui ne change pas de couleur. */
  color?: string | null
  /** La puissance estimée de la lampe en watts (House API) ; null pour un modèle inconnu. */
  watts?: number | null
}

/** Une pièce du pont Hue et ses lampes. */
export interface HueRoom {
  id: string
  name: string
  on: boolean
  bri: number | null
  lights: HueLight[]
}

/** Une règle d'automatisation du pont, en phrases (un horaire ou un détecteur de mouvement). */
export interface HueAutomation {
  id: string
  name: string
  enabled: boolean
  kind: 'horaire' | 'capteur'
  lines: string[]
}

/** Un détecteur de mouvement Hue avec sa température et sa luminosité. */
export interface HueSensor {
  id: string
  name: string
  presence: boolean | null
  /** Le dernier changement de l'état de mouvement (ISO, UTC), ou null. */
  presenceSince: string | null
  temperature: number | null
  lux: number | null
  dark: boolean | null
  battery: number | null
  reachable: boolean
}

/** Un changement : allumer ou éteindre (on), régler la luminosité (bri, 1 à 254), régler le blanc (ct, 153 à 500 mireds). */
export interface HueState {
  on?: boolean
  bri?: number
  ct?: number
}

/** Une caméra avec tout ce que la page sait d'elle. */
export interface Camera {
  name: string
  /** L'orientation actuelle de la caméra (son direct). */
  orientation: Orientation
  /** Le mode pluie (éteint, pluie, pluie forte) : allumé, la détection est coupée et une image est gardée toutes les 5 s. */
  rain?: RainMode
  /** La recherche des yeux (la nuit) tourne sur la caméra : la vidéo montre un œil. */
  eyes?: boolean
  /** La détection de mouvement tourne vraiment sur la caméra : la vidéo montre 🏃. */
  motion?: boolean
  /** Un mouvement est en cours maintenant (la caméra du salon seulement) : la vidéo montre « Mouvement détecté ». */
  moving?: boolean
}

/** Un message de l'onglet IA : une question, une réponse de Claude, ou le début d'une nouvelle conversation. */
export interface AiMessage {
  id: string
  role: 'user' | 'assistant' | 'reset'
  text: string
  /** Secondes depuis 1970. */
  at: number
  status?: 'pending' | 'working' | 'done' | 'error'
}

/** La note d'un point de récap (un clic sur 👍 ou 👎). */
export type RecapRating = 'interesting' | 'boring'

/** Un récap de la nuit (à 8 h) ou de la journée (à 20 h) par le Claude du mini PC : des points que l'utilisateur note. */
export interface Recap {
  id: string
  kind: 'night' | 'day'
  from: number
  to: number
  /** Quand Claude l'a écrit (secondes). */
  at: number
  title: string
  summary: string
  /** `more` : Claude le juge pas intéressant, rangé sous « Voir plus ». */
  points: { id: string; text: string; rating: RecapRating | null; more?: boolean }[]
}

/** La conversation de l'onglet IA et ce que Claude fait pour la question en cours. */
export interface AiState {
  messages: AiMessage[]
  /** Jusqu'où le chat a été vu, sur n'importe quel appareil (secondes depuis 1970) : la pastille des non lus est commune. */
  seenAt?: number
  /** Les derniers récaps, le plus récent d'abord ; montrés dans la conversation à leur heure. */
  recaps: Recap[]
  progress: { id: string; startedAt: number | null; steps: string[] } | null
}

/** La télé (`/cast`) : la caméra dont le direct y est diffusé, ou null. */
export interface CastState {
  camera: string | null
}

/** Le bouton « Intrusion » de Home : l'alarme sonne et les lampes s'allument ; `since` en secondes depuis 1970. */
export interface IntrusionState {
  active: boolean
  since: number | null
}

/** L'automatisation « départ et retour en voiture » : `parked` : la voiture est dans l'allée du portail (null tant que l'état n'est pas appris). */
export interface CarAbsenceState {
  enabled: boolean
  parked: boolean | null
}

/** L'absence (onglet Automatisations) : `since` en secondes depuis 1970, null si présent. */
export interface AbsenceState {
  away: boolean
  since: number | null
}

/** L'anti-voleur (onglet Automatisations) : la présence est simulée par des lumières. */
export interface NightClubState {
  enabled: boolean
}

export interface AntiTheftState {
  enabled: boolean
}

/** « Bloquer les nouveaux appareils » (onglet Automatisations). */
export interface WifiGuardState {
  enabled: boolean
}

/** La détection d'intrusion (onglet Automatisations) : un mouvement de la caméra du salon lance l'intrusion. */
export interface MotionIntrusionState {
  enabled: boolean
  /** Faux : sans l'alarme sur l'enceinte. */
  siren: boolean
}

/** Le mode vacances (onglet Automatisations) : `since` en secondes depuis 1970, null s'il est coupé. */
export interface VacationState {
  enabled: boolean
  since: number | null
}

/** Les clims programmées (onglet Automatisations) : heures « HH:MM », heure de Paris. */
export interface AcSchedule {
  enabled: boolean
  units: string[]
  on: string
  off: string
}

/** Les alarmes de l'enceinte Google Home : `slots` associe une heure « HH:00 » ou « HH:30 » au numéro de son (un créneau absent est coupé), `ringing` le son qui joue, `configured` : l'enceinte peut sonner. */
export interface AlarmSound {
  id: number
  name: string
}
export interface AlarmsState {
  configured: boolean
  slots: Record<string, number>
  sounds: AlarmSound[]
  ringing: number | null
}

/** La clim du salon selon le dehors : activée ou non, le dernier palier envoyé et la température lue par le groupe extérieur (null : inconnue). */
export type AcOutdoorStep = 'freezing' | 'cold' | 'mild' | 'off'
export interface AcOutdoorRule {
  enabled: boolean
  step: AcOutdoorStep | null
  outsideTemp: number | null
}

/** Les automatismes de Claude que l'on peut couper : les récaps de 8 h et 20 h, les alertes des caméras dans le chat, la suppression des clips vides. */
export interface ClaudeAutomations {
  recaps: boolean
  alerts: boolean
  /** Les clips où le scan de Claude ne voit rien sont supprimés (par House Sync). */
  emptyClips: boolean
  scan: boolean
}

/** Un détecteur d'ouverture de la maison (`GET /zigbee`). */
export interface Opening {
  id: string
  name: string
  paired: boolean
  open: boolean | null
  battery: number | null
  at: number | null
  alert: boolean
}

export interface ZigbeeState {
  online: boolean
  pairing: string | null
  openings: Opening[]
}
