import type { ArchView } from '@house/ui'
import { SETTINGS, SOFTWARE } from './architectureParts'

/** Ce qui se branche : les caméras sur deux switchs PoE, le mini PC, la box, les appareils de la maison et l'accès par WireGuard. */
const HARDWARE: ArchView = {
  id: 'hardware',
  label: 'Matériel',
  ariaLabel:
    'Vue matériel : les Reolink alimentées en PoE par deux switchs ES208GP, branchés au secteur ; le switch 1 est relié au mini PC ; les deux switchs rejoignent la box ; le PC de la maison et les appareils connectés (pont Hue, clims, ESP32 des volets, prise) rejoignent la box en WiFi ou en RJ45 ; depuis l’extérieur, un téléphone rejoint la box par un tunnel VPN WireGuard à travers internet',
  viewBox: '0 0 1000 600',
  panels: [
    { id: 'cameras', x: 20, y: 20, w: 200, h: 430, tone: 'panel', title: 'Caméras' },
    { id: 'pc', x: 450, y: 20, w: 330, h: 430, tone: 'panel', title: 'Mini PC' },
    { id: 'home', x: 810, y: 20, w: 170, h: 430, tone: 'panel', title: 'Maison' },
    { id: 'outside', x: 20, y: 475, w: 960, h: 110, tone: 'panel', title: 'Hors de la maison (4G ou autre WiFi)' },
  ],
  boxes: [
    { id: 'cam1', x: 35, y: 55, w: 170, h: 56, tone: 'plain', title: 'voliere-exterieur', lines: ['RLC-810A · port 3'] },
    { id: 'cam2', x: 35, y: 121, w: 170, h: 56, tone: 'plain', title: 'voliere-interieur', lines: ['RLC-810A · port 4'] },
    { id: 'cam3', x: 35, y: 187, w: 170, h: 56, tone: 'plain', title: 'salon-de-jardin', lines: ['RLC-810A · port 7'] },
    { id: 'cams2', x: 35, y: 260, w: 170, h: 150, tone: 'plain', title: 'Switch 2', lines: ['voliere-toit', 'potager · portail', 'pommier (RLC-811A, zoom)', 'pommier-inverse', 'ports : SWITCH2_PORTS'] },
    { id: 'switch1', x: 250, y: 95, w: 160, h: 100, tone: 'plain', title: 'Switch 1 · ES208GP', lines: ['8 ports PoE+ · 64 W', '192.168.1.33', 'alimentation ⚡'] },
    { id: 'switch2', x: 250, y: 285, w: 160, h: 100, tone: 'plain', title: 'Switch 2 · ES208GP', lines: ['8 ports PoE+ · 64 W', '192.168.1.143', 'alimentation ⚡'] },
    { id: 'mini', x: 475, y: 95, w: 280, h: 120, tone: 'plain', title: 'Mini PC · Docker Compose', lines: ['ACEMAGIC K1 · Ryzen 5 7530U · 16 Go', 'SSD 1 To : système, Docker, clips', '192.168.1.139 · mini.local'] },
    { id: 'pc', x: 825, y: 55, w: 140, h: 70, tone: 'plain', title: 'PC', lines: ['ouvre les applications', 'WiFi'] },
    { id: 'box', x: 825, y: 175, w: 140, h: 100, tone: 'plain', title: 'Box', lines: ['Freebox · internet', 'WiFi · DHCP', 'serveur WireGuard'] },
    { id: 'devices', x: 825, y: 320, w: 140, h: 110, tone: 'plain', title: 'Appareils', lines: ['pont Hue · clims', 'ESP32 des volets', 'prise Kasa', 'WiFi ou RJ45'] },
    { id: 'remote', x: 60, y: 505, w: 210, h: 60, tone: 'plain', title: 'Téléphone', lines: ['appli WireGuard · 8080 · 8081'] },
    { id: 'internet', x: 400, y: 505, w: 200, h: 60, tone: 'dashed', title: 'Internet', lines: ['tunnel chiffré'] },
  ],
  arrows: [
    { id: 'cam1', d: 'M205 83 H225 V125 H248', both: true },
    { id: 'cam2', d: 'M205 149 H248', both: true },
    { id: 'cam3', d: 'M205 215 H225 V170 H248', both: true },
    { id: 'cams2', d: 'M205 335 H248', both: true },
    { id: 'mini', d: 'M412 145 H473', both: true },
    { id: 'box1', d: 'M412 175 H435 V235 H823', both: true },
    { id: 'box2', d: 'M412 345 H445 V262 H823', both: true },
    { id: 'wifi', d: 'M895 127 V173', both: true },
    { id: 'devices', d: 'M895 318 V277', both: true, dashed: true },
    { id: 'tunnel1', d: 'M272 535 H398', both: true, vpn: true },
    { id: 'tunnel2', d: 'M602 535 H990 V225 H967', both: true, vpn: true },
  ],
  labels: [
    { id: 'poe', x: 250, y: 85, text: 'PoE (courant et réseau)', note: true },
    { id: 'rj45', x: 442, y: 136, text: 'RJ45', anchor: 'middle' },
    { id: 'rj45-1', x: 630, y: 229, text: 'RJ45 · switch 1 vers la box', anchor: 'middle' },
    { id: 'rj45-2', x: 630, y: 256, text: 'RJ45 · switch 2 vers la box', anchor: 'middle' },
    { id: 'services1', x: 475, y: 320, text: 'go2rtc · motion · House Sync', note: true },
    { id: 'services2', x: 475, y: 338, text: 'House API et WebApp · Claude (house-ai)', note: true },
    { id: 'wifi', x: 905, y: 155, text: 'WiFi' },
    { id: 'devices', x: 905, y: 302, text: 'WiFi' },
    { id: 'tunnel', x: 790, y: 526, text: 'tunnel WireGuard (UDP)', anchor: 'middle', vpn: true },
    { id: 'tunnel-note', x: 790, y: 556, text: 'seul port ouvert sur la box', anchor: 'middle', note: true },
  ],
}

/** Les interfaces : les pages web, le paquet @house/ui qu'elles partagent, et les deux programmes qui les servent. */
const INTERFACES: ArchView = {
  id: 'interfaces',
  label: 'Interfaces',
  ariaLabel:
    'Vue interfaces : la WebApp, la page de House Sync et la page Chez Matou s’ouvrent dans le navigateur et utilisent les composants de @house/ui, documentés par Storybook ; la WebApp et Chez Matou appellent House API, la page de House Sync appelle House Sync ; House API relaie go2rtc, lit la base et le SSD, écrit les actions de l’utilisateur et commande les appareils ; House Sync interroge l’enregistreur et écrit les observations',
  viewBox: '0 0 1000 570',
  panels: [
    { id: 'browser', x: 20, y: 20, w: 960, h: 150, tone: 'panel', title: 'Navigateur' },
    { id: 'ui', x: 20, y: 200, w: 960, h: 105, tone: 'panel', title: '@house/ui' },
    { id: 'mini', x: 20, y: 330, w: 960, h: 220, tone: 'warm', title: 'Mini PC · Docker' },
  ],
  boxes: [
    { id: 'webapp', x: 40, y: 60, w: 280, h: 90, tone: 'green', title: 'WebApp', lines: ['https://mini.local:8080', 'onglets · chat de Claude'] },
    { id: 'syncpage', x: 360, y: 60, w: 280, h: 90, tone: 'green', title: 'Page de House Sync', lines: ['https://mini.local:8081', 'onglets · Documentation'] },
    { id: 'matou', x: 680, y: 60, w: 280, h: 90, tone: 'plain', title: 'Chez Matou', lines: ['/chezmatou · réseau local', 'page invité'] },
    { id: 'components', x: 40, y: 232, w: 640, h: 60, tone: 'green', title: 'Composants communs', lines: ['boutons, onglets, tableaux, vidéo, frise, schémas, documentation'] },
    { id: 'storybook', x: 700, y: 232, w: 260, h: 60, tone: 'dashed', title: 'Storybook', lines: ['sur le PC : npm run storybook'] },
    { id: 'api', x: 40, y: 375, w: 300, h: 120, tone: 'green', title: 'House API', lines: ['HTTPS 8080 · clé → cookie', 'caméras · direct · clips', 'lumières · volets · clims', 'prise · box · automatisations'] },
    { id: 'sync', x: 370, y: 375, w: 260, h: 120, tone: 'green', title: 'House Sync', lines: ['HTTPS 8081 · même clé', 'polling · copie des clips', 'seul à écrire les observations'] },
    { id: 'ext-go2rtc', x: 660, y: 368, w: 300, h: 45, tone: 'dashed', title: 'go2rtc et motion', lines: [] },
    { id: 'ext-db', x: 660, y: 425, w: 300, h: 45, tone: 'dashed', title: 'SQLite et SSD (clips, images)', lines: [] },
    { id: 'ext-devices', x: 660, y: 482, w: 300, h: 45, tone: 'dashed', title: 'Switchs, Hue, ESP32, clims, prise, box', lines: [] },
  ],
  arrows: [
    { id: 'webapp-api', d: 'M180 152 V373' },
    { id: 'syncpage-sync', d: 'M500 152 V373' },
    { id: 'matou-api', d: 'M820 152 V185 H320 V373' },
    { id: 'ui-webapp', d: 'M260 230 V152' },
    { id: 'ui-syncpage', d: 'M440 230 V152' },
    { id: 'storybook-ui', d: 'M698 262 H682' },
    { id: 'api-go2rtc', d: 'M342 392 H355 V352 H645 V390 H658', dashed: true },
    { id: 'sync-go2rtc', d: 'M632 400 H658', dashed: true },
    { id: 'sync-db', d: 'M632 447 H658', dashed: true },
    { id: 'api-db', d: 'M190 497 V515 H645 V455 H658', dashed: true },
    { id: 'api-devices', d: 'M300 497 V532 H650 V505 H658', dashed: true },
  ],
  labels: [
    { id: 'webapp-api', x: 188, y: 340, text: 'clé, cookie' },
    { id: 'syncpage-sync', x: 508, y: 340, text: 'même clé' },
    { id: 'matou-api', x: 570, y: 180, text: 'lien avec clé (réseau local)', anchor: 'middle' },
    { id: 'ui', x: 268, y: 196, text: 'rendu', note: true },
    { id: 'api-go2rtc', x: 500, y: 347, text: 'relaie le direct', anchor: 'middle' },
    { id: 'api-db', x: 420, y: 511, text: 'lit · écrit les actions', anchor: 'middle' },
    { id: 'api-devices', x: 420, y: 528, text: 'commande', anchor: 'middle' },
  ],
}

/** Les schémas d'architecture, par id de la ligne `{{schema:id}}` des pages. */
export const ARCH_VIEWS: Record<string, ArchView> = {
  'arch-materiel': HARDWARE,
  'arch-logiciel': SOFTWARE,
  'arch-reglages': SETTINGS,
  'arch-interfaces': INTERFACES,
}
