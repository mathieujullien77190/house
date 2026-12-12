/** Ce que renvoient les services de House Sync. */

export interface TableSummary {
  name: string
  columns: string[]
  count: number
  /** Les filtres que la page propose : le choix d'une valeur (caméra, matériel Hue) et/ou la date. */
  filters?: { match: 'camera' | 'name' | 'cle' | null; date: boolean }
  /** Les sommes de la table entière (heating_log : minutes et cost). */
  sums?: Record<string, number>
}

export interface Overview {
  database: { path: string; size: number; tables: TableSummary[] }
  backup: {
    path: string
    clips: { count: number; size: number }
    snapshots: { count: number; size: number }
    /** Le disque qui porte le dossier backup : sa taille, ce qui reste libre et ce que le système garde pour root, en octets (0 si illisible). */
    disk: { total: number; free: number; reserved: number }
  }
}

export type Cell = string | number | null

export interface Page<T> {
  items: T[]
  total: number
  page: number
  size: number
}

export type Row = Record<string, Cell>

/** Le filtre d'un tableau : une valeur choisie (vide : toutes) et un jour (« 2026-11-07 », vide : tous). */
export interface Filter {
  match: string
  day: string
}

/** Une page filtrée, avec les valeurs que le choix peut prendre. */
export interface FilteredPage<T> extends Page<T> {
  options: string[]
  /** Les sommes des colonnes que la table totalise (heating_log : minutes et cost), sur toutes les lignes du filtre. */
  sums?: Record<string, number>
}

export interface BackupFile {
  path: string
  size: number
  modifiedMs: number
}

/** Un clip du disque backup : ses deux versions, l'original (H.265 4K) et la copie légère (H.264 720p), si elles existent. */
export interface ClipGroup {
  /** clips/<caméra>/<id>, sans extension. */
  id: string
  original: BackupFile | null
  light: BackupFile | null
  modifiedMs: number
}

/** Un fichier du disque backup à montrer dans le panneau : un clip (vidéo) ou une image. */
export interface Media {
  path: string
  kind: 'video' | 'image'
}

/** L'énergie des caméras depuis le début du suivi (estimation) ; `since` : ISO, null tant qu'aucun relevé n'a réussi. Par caméra : `on` allumée en ce moment (null : inconnu), `onSeconds` le temps allumée depuis `onSince` (null : jamais relevé). */
export interface CameraEnergy {
  since: string | null
  cameras: { camera: string; kwh: number; cost: number; watts: number | null; on: boolean | null; onSeconds: number | null; onSince: string | null }[]
  total: { kwh: number; cost: number }
}

/** L'énergie des lampes Hue depuis le début du suivi (estimation), la plus gourmande d'abord ; `since` : ISO, null tant qu'aucun relevé n'a réussi. */
export interface LampEnergy {
  since: string | null
  lamps: { lamp: string; kwh: number; cost: number; watts: number | null; on: boolean | null; onSeconds: number | null; onSince: string | null }[]
  total: { kwh: number; cost: number }
}

/** L'énergie des pompes à chaleur depuis le début du suivi, d'après la puissance que chaque unité dit consommer ; `since` : ISO, null tant qu'aucun relevé n'a réussi. L'unité « chambre-matou » porte le groupe extérieur entier. */
export interface AcEnergy {
  since: string | null
  units: { unit: string; name: string; kwh: number; cost: number; watts: number | null; on: boolean | null; onSeconds: number | null; onSince: string | null }[]
  total: { kwh: number; cost: number }
}

/** L'énergie du processeur du mini PC depuis le début du suivi (estimation, sans carte mère ni SSD) ; `since` : ISO, null tant qu'aucun relevé n'a réussi. */
export interface MachineEnergy {
  since: string | null
  kwh: number
  cost: number
  /** La puissance actuelle (W) du processeur ; null tant qu'aucun relevé n'a réussi. */
  watts: number | null
  /** Allumé en ce moment (null : inconnu), le temps allumé en secondes depuis `onSince` (null : jamais relevé). */
  on: boolean | null
  onSeconds: number | null
  onSince: string | null
}

/** Un relevé de température : l'heure (secondes depuis 1970, début d'heure), la source (« Météo », « Clim salon », « Hue motion exterieur ») et les degrés Celsius. */
export interface TemperaturePoint {
  at: number
  name: string
  celsius: number
}

/** La consommation de la baie réseau (mini PC, switchs et leurs caméras, box, pont Hue), MESURÉE par sa prise Tapo ; elle contient déjà les caméras et le mini PC. */
export type RackEnergy = MachineEnergy & {
  /** Ce que le mini PC (processeur) et les caméras ont consommé depuis le début de la mesure de la baie : à retirer de la baie pour avoir « le reste ». */
  inside?: { kwh: number; cost: number }
}

/** Une source de l'onglet Consommation. */
export type EnergySource = 'cameras' | 'lamps' | 'machine' | 'ac' | 'heating' | 'rack' | 'fridge' | 'desk' | 'washer' | 'tv'

/** La puissance d'une source relevée à `at` (secondes depuis 1970), pour la vue « Instant ». */
export interface LivePoint {
  source: EnergySource
  at: number
  watts: number
}

/** L'énergie (Wh) et le coût (€) d'une source pendant l'heure qui commence à `at` (secondes depuis 1970). */
export interface EnergyPoint {
  source: EnergySource
  at: number
  wh: number
  cost: number
}

/** La consommation du chauffage depuis le début du journal (estimation : minutes allumées × puissance du radiateur) ; `watts` : 2000 pendant une activation, 0 sinon. */
export type HeatingEnergy = MachineEnergy

/** Un nœud de l'arbre de la consommation : un appareil (feuille) ou un groupe dont les chiffres sont la somme de ses enfants. `watts` : puissance actuelle (null : inconnue), `kwh` et `cost` : depuis le début du suivi. Le temps allumé n'a de sens que pour un appareil : `on` (allumé en ce moment, null : inconnu), `onSeconds` depuis `onSince` (null : jamais relevé) ; un groupe n'a que `lit`, le nombre d'appareils allumés sur ceux dont l'état est connu (null : aucun connu). */
export interface EnergyNode {
  id: string
  label: string
  watts: number | null
  kwh: number
  cost: number
  on: boolean | null
  onSeconds: number | null
  onSince: string | null
  /** Début du suivi (ISO) des appareils mesurés par une prise (frigo, bureau) : sert à la moyenne par an ; absent ailleurs. */
  since?: string | null
  lit: { on: number; total: number } | null
  children: EnergyNode[]
}

export interface System {
  /** La mémoire en octets ; null si elle ne se lit pas. */
  memory: { total: number; available: number } | null
  /** Le processeur : part utilisée (0 à 100), threads et charge moyenne sur une minute. */
  cpu: { percent: number; threads: number; load1: number; perThread: number[] } | null
}

export interface Specs {
  hostname: string
  os: string
  kernel: string
  architecture: string
  uptimeSeconds: number
  bios: string | null
  cpu: { model: string; cores: number; threads: number; maxMhz: number | null } | null
  /** La mémoire vue par le système, en octets. */
  memory: number | null
  disk: { model: string; size: number; rotational: boolean } | null
}

/** Une carte réseau physique de la machine : le câble RJ45 (ethernet) ou le WiFi. */
export interface NetworkInterface {
  name: string
  kind: 'ethernet' | 'wifi'
  up: boolean
  /** Câble branché ou associé à un point d'accès ; null si la carte ne le dit pas. */
  connected: boolean | null
  speedMbps: number | null
  duplex: string | null
  mac: string
  rxBytes: number
  txBytes: number
  signalDbm: number | null
}

/** L'état du pont Philips Hue : joignable ou non depuis la machine (sa fiche publique, sans clé). */
export interface HueBridge {
  /** Une adresse de pont est réglée ; sinon rien à montrer. */
  configured: boolean
  reachable: boolean
  address: string
  name: string | null
  model: string | null
  apiVersion: string | null
  softwareVersion: string | null
}

export interface DockerContainer {
  name: string
  service: string
  image: string
  state: string
  exitCode: number | null
  startedAt: string
  restartPolicy: string
  command: string
  ports: string[]
  networks: string[]
  mounts: { type: string; source: string; destination: string; writable: boolean }[]
  /** Les noms des variables d'environnement, jamais leurs valeurs. */
  envNames: string[]
  cpu: string
  memory: string
  memoryPercent: string
  network: string
  disk: string
  layerSize: string
  processes: { pid: string; user: string; cpu: string; mem: string; command: string }[]
}

export interface DockerGlobal {
  engine: {
    version: string | null
    storageDriver: string | null
    loggingDriver: string | null
    cgroupDriver: string | null
    rootDir: string | null
    os: string | null
    kernel: string | null
    cpus: number | null
    memory: number | null
    containers: number | null
    running: number | null
    paused: number | null
    stopped: number | null
    images: number | null
  }
  images: { repository: string; tag: string; size: string; created: string }[]
  networks: { name: string; driver: string; subnet: string; containers: string[] }[]
  diskUsage: { type: string; total: string; active: string; size: string; reclaimable: string }[]
  /** Les réglages du .env ; la valeur est null quand le nom évoque un secret. */
  env: { name: string; value: string | null }[]
}

export interface Docker {
  /** Le service de l'hôte répond-il ? Sinon les conteneurs et la configuration globale manquent. */
  serviceAvailable: boolean
  containers: DockerContainer[]
  global: DockerGlobal | null
  /** Le docker-compose.yml, null s'il ne se lit pas. */
  compose: string | null
  ageSeconds: number
}

/** Une chauffe du journal : début (secondes), durée programmée (secondes), puissances mesurées toutes les 10 s (vide : pas mesurée). */
export interface HeatingRun {
  at: number
  seconds: number
  watts: number[]
  /** La puissance moyenne mesurée pendant la chauffe (W) ; null : pas mesurée. */
  mean: number | null
}

/** Le fond rouge d'une intrusion : le moment (secondes depuis 1970) de la dernière intrusion non remise à zéro, ou null. */
export interface IntrusionAlertState {
  since: number | null
}
