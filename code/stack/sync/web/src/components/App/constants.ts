import type { TabId } from './types'

export const REFRESH_MS = 15_000
/** L'onglet Machine relit la mémoire et le processeur à ce rythme, et garde LIVE_CAPACITY mesures (2 minutes). */
export const LIVE_MS = 2_000
export const LIVE_CAPACITY = 60
export const TITLE = 'House Sync'
export const TABS_LABEL = 'Pages'
export const DEFAULT_TAB: TabId = 'db'
/** Une adresse `#doc/<page>` ouvre directement l'onglet Documentation sur cette page. */
export const DOCS_HASH = '#doc/'
export const TABS: { id: TabId; label: string }[] = [
  { id: 'db', label: 'Base' },
  { id: 'disk', label: 'Disque' },
  { id: 'energy', label: 'Consommation' },
  { id: 'system', label: 'Machine' },
  { id: 'docker', label: 'Docker' },
  { id: 'automations', label: 'Automatisations' },
  { id: 'settings', label: 'Réglages' },
  { id: 'docs', label: 'Documentation' },
]
export const DOCS_LOADING_TEXT = 'Chargement de la documentation…'
export const LOCKED_TEXT = 'Entrez votre clé.'
export const CHECKING_TEXT = 'Vérification…'
export const LOGOUT_LABEL = 'Quitter'
/** Le bouton du thème montre celui où il mène : 🌙 en clair, ☀️ en sombre. */
export const THEME_LABEL = { light: '🌙', dark: '☀️' } as const
export const THEME_TITLE = { light: 'Passer en thème sombre', dark: 'Passer en thème clair' } as const
export const DATABASE_TITLE = 'Base SQLite'
export const BACKUP_TITLE = 'Disque backup'
export const DISK_TITLE = 'Place sur le disque'
export const DISK_CHART_LABEL = 'Répartition de la place sur le disque : clips, images, base, autres fichiers et espace libre'
export const DOCKER_MISSING_TEXT =
  'Les conteneurs et la configuration du moteur manquent : le service house-docker de l’hôte ne répond pas (voir power/CLAUDE.md). Le docker-compose.yml, lui, est lu directement.'
export const DOCKER_NOTE =
  'Lu par un service de l’hôte (House Sync n’a jamais accès au socket Docker). Les variables d’environnement n’apparaissent que par leur nom, les processus que par leur nom de programme : ni mots de passe ni adresses de caméras.'
export const LIVE_START_LABEL = '−2 min'
export const LIVE_END_LABEL = 'maintenant'
export const LIVE_UNIT = '%'
export const THREADS_TITLE = 'Processeur par thread (2 dernières minutes)'
export const THREAD_WORD = 'Thread'
export const THREADS_GRID_CLASS = 'grid grid-cols-2 gap-x-4 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,14rem),1fr))]'
/** Le bureau commence à cette largeur (le point de rupture `lg` de Tailwind) ; en dessous, c'est la mise en page mobile. */
export const DESKTOP_QUERY = '(min-width: 1024px)'
export const CPU_MEMORY_TITLE = 'Processeur et mémoire (RAM)'
export const LIVE_TITLE = 'En direct (2 dernières minutes)'
export const LIVE_CPU_TITLE = 'Processeur'
export const LIVE_MEMORY_TITLE = 'Mémoire (RAM)'
export const LIVE_CPU_LABEL = 'Utilisation du processeur sur les deux dernières minutes'
export const LIVE_MEMORY_LABEL = 'Utilisation de la mémoire sur les deux dernières minutes'
export const DOCKER_GLOBAL_TITLE = 'Configuration globale'
export const DOCKER_ENV_TITLE = 'Réglages (.env)'
export const DOCKER_ENV_NOTE = 'Les mots de passe et les clés sont masqués : leur valeur n’est jamais lue.'
export const DOCKER_IMAGES_TITLE = 'Images'
export const DOCKER_NETWORKS_TITLE = 'Réseaux'
export const DOCKER_DISK_TITLE = 'Espace utilisé par Docker'
export const DOCKER_COMPOSE_TITLE = 'docker-compose.yml'
export const DOCKER_CONTAINERS_TITLE = 'Conteneurs'
export const SPECS_TITLE = 'Caractéristiques'
export const SPECS_MISSING_TEXT = 'Caractéristiques indisponibles.'
export const NETWORK_TITLE = 'Réseau'
export const BRIDGE_TITLE = 'Pont Hue'
export const NETWORK_MISSING_TEXT = 'Réseau indisponible.'
export const MEMORY_CHART_LABEL = 'Mémoire utilisée et disponible'
export const CPU_CHART_LABEL = 'Part du processeur utilisée et libre'
export const SYSTEM_MISSING_TEXT = 'Mesure indisponible.'
export const LOADING_TEXT = 'Chargement…'

/** Les graphiques l'un sous l'autre de 360 à 1024 px (mobile), côte à côte au-delà (bureau). */
export const GRID_CLASS = 'grid grid-cols-1 gap-x-4 lg:grid-cols-[repeat(auto-fit,minmax(min(100%,30rem),1fr))]'

export const ADDRESSES_TITLE = 'Adresses IP de la maison'
export const ADDRESSES_DETAIL = 'récapitulatif'
export const ADDRESS_COLUMNS = ['Adresse', 'Matériel', 'Port']
/** Une ligne par adresse : l’adresse, le matériel, le port utilisé. */
export const ADDRESS_ROWS: string[][] = [
  ['192.168.1.254', 'Freebox (la box)', ''],
  ['192.168.1.139 (mini.local)', 'Mini PC ACEMAGIC K1', '22, 8080, 8081, 8082, 8083'],
  ['192.168.1.33', 'Switch 1 TP-Link ES208GP', '80'],
  ['192.168.1.143', 'Switch 2 TP-Link ES208GP', '443'],
  ['192.168.1.141', 'Caméra Reolink voliere-exterieur', '554'],
  ['192.168.1.52', 'Caméra Reolink voliere-interieur', '554'],
  ['192.168.1.57', 'Caméra Reolink voliere-toit', '554'],
  ['192.168.1.171', 'Caméra Reolink salon-de-jardin', '554'],
  ['192.168.1.80', 'Caméra Reolink potager', '554'],
  ['192.168.1.195', 'Caméra Reolink portail', '554'],
  ['192.168.1.31', 'Caméra salon (ESP32-S3)', '80, 81'],
  ['192.168.1.116', 'Caméra Reolink RLC-811A pommier', '80, 554, 9000'],
  ['192.168.1.178', 'Caméra Reolink RLC-810A pommier-inverse', '554, 9000'],
  ['192.168.1.81', 'Pont Philips Hue', '80, 443'],
  ['192.168.1.144', 'ESP32 des volets Somfy (ESPSomfy-RTS, volet cuisine)', '80'],
  ['192.168.1.115', 'ESP32 servos des volets (page « Volet salon »)', '80'],
  ['192.168.1.101', 'Prise TP-Link Tapo P110 (frigo)', '80'],
  ['192.168.1.7', 'Prise TP-Link Tapo P110 (bureau : PC fixe, écrans, ESP32, mesure)', '80'],
  ['192.168.1.136', 'Prise TP-Link Tapo P110 (machine à laver, mesure)', '80'],
  ['192.168.1.200', 'Prise TP-Link Tapo P110 (chauffage de la volière)', '80'],
  ['192.168.1.114', 'Prise TP-Link Tapo P110 (baie réseau, mesure)', '80'],
  ['192.168.1.130', 'Clim chambre invité (module MAC-577IF-E)', '80'],
  ['192.168.1.91', 'Clim chambre Matou (module MAC-577IF-E)', '80'],
  ['192.168.1.6', 'Clim salon (module MAC-577IF-E)', '80'],
  ['192.168.1.97', 'Télé : Chromecast', '8009'],
  ['192.168.1.63', 'Téléphone posé sur la table ronde (Core-M6)', ''],
  ['192.168.1.67', 'Enceinte Google Home Mini (alarmes)', '8009'],
  ['192.168.1.47', 'Freebox Player POP (box de la télé)', ''],
  ['192.168.1.113', 'Répéteur WiFi', ''],
  ['192.168.1.186', 'Répéteur WiFi du relais de chauffage', ''],
  ['192.168.1.66', 'PC fixe', ''],
  ['192.168.1.72', 'PC portable', ''],
  ['192.168.1.0/24', 'Réseau de la maison (Freebox)', ''],
  ['192.168.27.139', 'Mini PC vu du VPN WireGuard', '8080, 8081'],
  ['192.168.27.0/24', 'Réseau du VPN WireGuard (Freebox)', ''],
  ['IP publique (voir Freebox OS)', 'IP publique de la Freebox', 'aucun port ouvert'],
  ['172.17 à 172.21.x.x', 'Réseaux Docker internes du mini PC', '1984, 8554, 8080'],
]
