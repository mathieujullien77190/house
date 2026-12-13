// La configuration de l'API, lue une fois dans l'environnement et validée au démarrage.
import { existsSync } from 'node:fs'
import { isIPv4 } from 'node:net'
import { resolve } from 'node:path'

export interface Config {
  port: number
  /** Le dossier de la WebApp compilée, servie en statique. */
  webDir: string
  /** Le disque backup écrit par House Sync (base SQLite et clips), monté en lecture seule. */
  dataDir: string
  /** Le dossier où l'API garde ce qu'elle écrit (les positions des ampoules) : le seul qu'elle modifie, avec le PoE du switch. */
  stateDir: string
  /** La clé que l'utilisateur donne depuis la WebApp. */
  apiKey: string
  /** Les go2rtc, sur le réseau Docker (ports internes, jamais publiés) : un par enregistreur ; le premier est celui par défaut. */
  go2rtcUrls: string[]
  /** La carte de la caméra du salon (ESP32 sans enregistreur, `FEEDER_URL`) : son état dit si elle répond ; vide : jugée comme les autres caméras. */
  feederUrl: string
  /** Le jeton d'accès de la carte (`FEEDER_TOKEN`) ; jamais journalisé ni rendu. */
  feederToken: string
  /** Le switch PoE (page web, réseau de la maison) et le port de chaque caméra ; null sans mot de passe : poe répond 503. */
  switchPoe: { url: string; user: string; password: string; ports: Record<string, number> } | null
  /** Le deuxième switch PoE (SWITCH2_*), facultatif : null sans adresse ni mot de passe. Même forme que `switchPoe`. */
  switchPoe2: { url: string; user: string; password: string; ports: Record<string, number>; fingerprint: string } | null
  /** Le pont Philips Hue (réseau de la maison) et sa clé d'application ; null sans clé : hue répond 503. */
  hue: { url: string; key: string } | null
  /** La prise connectée du chauffage (réseau de la maison) ; null sans PLUG_HOST : plug répond 503. `tapo` : le compte Tapo quand c'est une Tapo P110 (PLUG_TYPE=tapo, avec TAPO_EMAIL et TAPO_PASSWORD) ; null : une Kasa HS100 (port 9999). */
  plug: { host: string; port: number; tapo: { email: string; password: string } | null } | null
  /** La prise TP-Link Tapo P110 de la baie réseau (mesure seule) : adresse et compte Tapo ; null s'il en manque un : rack répond 503. */
  rackPlug: { host: string; email: string; password: string } | null
  /** La prise Tapo P110 du frigo (mesure seule, avec le même compte Tapo) ; null sans FRIDGE_HOST ou sans compte : fridge répond 503. */
  fridgePlug: { host: string; email: string; password: string } | null
  /** La prise Tapo P110 du bureau (PC fixe, écrans, deux ESP32 ; mesure seule, même compte Tapo) ; null sans DESK_HOST ou sans compte : desk répond 503. */
  deskPlug: { host: string; email: string; password: string } | null
  /** La prise Tapo P110 de la machine à laver (mesure seule, même compte Tapo) ; null sans WASHER_HOST ou sans compte : washer répond 503. */
  washerPlug: { host: string; email: string; password: string } | null
  /** Le courtier MQTT de Zigbee2MQTT ; vide : zigbee répond 503. */
  mqttUrl: string
  /** La Freebox (API locale v16) : adresse, application autorisée et son jeton ; null sans FREEBOX_APP_TOKEN. */
  freebox: { url: string; appId: string; appToken: string } | null
  /** Les climatisations Mitsubishi (AC_UNITS="salon:Salon:192.168.1.130" : identifiant, nom, adresse du module Wi-Fi de l'unité, séparés par des virgules) ; vide : ac répond 503. */
  acUnits: { id: string; name: string; host: string }[]
  /** Les caméras à zoom optique motorisé (CAMERA_ZOOMS="pommier:7,portail:8" : le nom de la caméra puis le numéro de ses variables CAMERA<n>_IP, CAMERA<n>_USER et CAMERA<n>_PASSWORD) ; une caméra sans adresse ou sans mot de passe est ignorée ; aucune : le zoom répond 404. */
  cameraZooms: { camera: string; host: string; user: string; password: string }[]
  /** Les caméras à projecteur (CAMERA_SPOTLIGHTS="pommier:7,potager:5", même écriture que CAMERA_ZOOMS) ; une caméra sans adresse ou sans mot de passe est ignorée. */
  cameraSpotlights: { camera: string; host: string; user: string; password: string }[]
  /** Les volets roulants (SHUTTERS="1:Salon,2:Chambre:19" : le numéro du volet dans le firmware de l'ESP32, son nom, puis, facultatif, le temps qu'il met à se fermer en entier, en secondes : il donne le bouton « Fermer à moitié ») ; vide : shutters répond 503. Par défaut les quatre volets de la maison : PC, salon, porte, cuisine. */
  shutters: { id: string; name: string; shadeId: number; closeSeconds?: number }[]
  /** Les volets qui ont l'action automatique « ouvrir au lever du soleil, fermer à son coucher » (SHUTTERS_AUTO, leurs identifiants séparés par des virgules ; par défaut tous les volets). */
  shuttersAuto: string[]
  /** L'ESP32 (firmware ESPSomfy-RTS) qui envoie les ordres radio ; null : SIMULATION, aucun ordre n'est envoyé (SHUTTERS_ESP_URL). */
  shuttersEspUrl: string | null
  /** Les volets pilotés par les servos de l'ESP32 Nice (SHUTTERS_SERVO, leurs numéros séparés par des virgules ; par défaut 2,5,6 : salon, PC, porte) : les autres volets vont à l'ESP32 Somfy. */
  shuttersServo: number[]
  /** Le détecteur Hue qui éteint la prise (option « éteindre au mouvement »), par son nom chez le pont. */
  plugMotionSensor: string
  /** Le détecteur Hue dont la température décide du chauffage automatique (PLUG_TEMPERATURE_SENSOR ; par défaut le détecteur du mouvement). */
  plugTemperatureSensor: string
  /** La position de la maison : le lever et le coucher du soleil (le champ `night` du statut du chauffage). */
  housePosition: { latitude: number; longitude: number }
  /** La télé (Chromecast) : son adresse (CAST_HOST), celle du mini PC qu'elle appelle (CAST_MEDIA_HOST) et le port du serveur HTTP de la vidéo (CAST_PORT, 8083) ; null sans les deux adresses IPv4 : cast répond 503. */
  cast: { host: string; mediaHost: string; mediaPort: number } | null
  /** L'enceinte Google Home des alarmes : son adresse (ALARM_HOST), avec CAST_MEDIA_HOST et CAST_PORT comme pour la télé (le serveur HTTP des sons est le même) ; null sans les deux adresses IPv4 : les alarmes se règlent mais rien ne sonne. */
  alarm: { host: string; mediaHost: string; mediaPort: number } | null
  /** Le bot Telegram qui reçoit les messages de la maison (TELEGRAM_BOT_TOKEN, secret, et TELEGRAM_CHAT_ID) ; null sans les deux : rien n'est envoyé. */
  telegram: { token: string; chatId: string } | null
  /** L'enregistreur (motion), sur le réseau Docker : le bouton « Enregistrer » de la WebApp lui parle par /record ; null sans RECORDER_URL : /record répond 503. */
  recorderUrl: string | null
  /** Le certificat de la maison ; absent, l'API reste en HTTP (développement). */
  tls: { cert: string; key: string } | null
  /** La page de House Sync (SYNC_URL, par exemple https://sync:8081) : l'API lui envoie les lignes de journal (chauffage, volets) ; vide : elles ne sont pas notées. */
  syncUrl: string
  /** Le nom que le certificat de House Sync porte (SYNC_SERVERNAME, `localhost` par défaut). */
  syncServername: string
  /** La clé de la page invité du réseau (LAN_KEY, 16 caractères au moins) ; absente ou trop courte : les routes `/lan` répondent 503. Distincte de API_KEY. */
  lanKey: string
  /** La clé du Claude du mini PC (CLAUDE_KEY, 16 caractères au moins) : lister les événements, lire un clip, marquer un clip repéré (`middleware/claudeKey.ts`) ; absente : rien. */
  claudeKey?: string
  /** Le nom d'hôte de l'adresse de la page (LAN_HOST, `chezmatou.local` par défaut : un alias mDNS du mini PC, `docs/deploiement.md`) ; le certificat de la maison doit le contenir. */
  lanHost: string
  /** Les préfixes IPv6 (/64) du réseau de la maison (LAN_IPV6_PREFIXES, séparés par des virgules) que le filtre « réseau local » de `/lan` accepte en plus des adresses privées. */
  lanIpv6Prefixes: string[]
  /** Le certificat public de l'autorité de la maison, que l'API propose au téléchargement (/rootCA.crt) ; vide : pas de téléchargement. */
  caCert: string
}

const MIN_KEY_LENGTH = 8

/** « 1:Salon,2:Chambre » en volets : le numéro du volet dans le firmware (qui sert aussi d'identifiant) puis son nom. Une entrée mal écrite est ignorée. */
const DEFAULT_SHUTTERS = '1:Volet PC,2:Volet salon,3:Volet porte,4:Volet cuisine'

export const parseShutters = (text: string): { id: string; name: string; shadeId: number; closeSeconds?: number }[] =>
  text
    .split(',')
    .map((part) => /^\s*(\d+)\s*:\s*(.+?)\s*(?::\s*(\d+)\s*)?$/.exec(part))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({ id: match[1], name: match[2], shadeId: Number(match[1]), ...(match[3] && Number(match[3]) > 0 ? { closeSeconds: Number(match[3]) } : {}) }))

/** « salon:Salon:192.168.1.130,chambre:Chambre:192.168.1.6 » en unités de climatisation. Une entrée mal écrite est ignorée. */
export const parseAcUnits = (text: string): { id: string; name: string; host: string }[] =>
  text
    .split(',')
    .map((part) => /^\s*([\w-]+)\s*:\s*(.+?)\s*:\s*(\d{1,3}(?:\.\d{1,3}){3})\s*$/.exec(part))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({ id: match[1], name: match[2], host: match[3] }))

/** Par défaut les deux RLC-811A : pommier (CAMERA7_*) et portail (CAMERA8_*). */
const DEFAULT_CAMERA_ZOOMS = 'pommier:7,portail:8'
/** Les caméras dont on commande le projecteur : pommier (CAMERA7_*) et potager (CAMERA5_*). */
const DEFAULT_CAMERA_SPOTLIGHTS = 'pommier:7,potager:5'

/** « pommier:7,portail:8 » en caméras à zoom optique : l'adresse et le compte viennent des variables CAMERA<n>_* (celles de go2rtc). Une entrée mal écrite, sans adresse ou sans mot de passe est ignorée. */
export const parseCameraZooms = (text: string, env: NodeJS.ProcessEnv): Config['cameraZooms'] =>
  text
    .split(',')
    .map((part) => /^\s*([\w-]+)\s*:\s*(\d+)\s*$/.exec(part))
    .filter((match): match is RegExpExecArray => match !== null)
    .map((match) => ({
      camera: match[1],
      host: (env[`CAMERA${match[2]}_IP`] ?? '').trim(),
      user: env[`CAMERA${match[2]}_USER`] || 'admin',
      password: env[`CAMERA${match[2]}_PASSWORD`] ?? '',
    }))
    .filter((camera) => camera.host !== '' && camera.password !== '')

/** « voliere-exterieur:7,jardin:3 » (caméra:port du switch). */
const parsePorts = (text: string): Record<string, number> => {
  const ports: Record<string, number> = {}
  for (const pair of text.split(',')) {
    const [camera, port] = pair.split(':').map((part) => part.trim())
    if (camera && /^[1-8]$/.test(port ?? '')) ports[camera] = Number(port)
  }
  return ports
}

/** CAST_HOST et CAST_MEDIA_HOST, deux adresses IPv4 : la première est comparée à celle des demandes de vidéo, la seconde va dans l'adresse donnée à la télé (qui ne résout pas mini.local). */
const parseCast = (env: NodeJS.ProcessEnv): Config['cast'] => {
  const host = (env.CAST_HOST ?? '').trim()
  const mediaHost = (env.CAST_MEDIA_HOST ?? '').trim()
  if (!isIPv4(host) || !isIPv4(mediaHost)) return null
  return { host, mediaHost, mediaPort: Number(env.CAST_PORT || 8083) }
}

/** ALARM_HOST (l'enceinte) et CAST_MEDIA_HOST (le mini PC vu d'elle), deux adresses IPv4. */
const parseAlarm = (env: NodeJS.ProcessEnv): Config['alarm'] => {
  const host = (env.ALARM_HOST ?? '').trim()
  const mediaHost = (env.CAST_MEDIA_HOST ?? '').trim()
  if (!isIPv4(host) || !isIPv4(mediaHost)) return null
  return { host, mediaHost, mediaPort: Number(env.CAST_PORT || 8083) }
}

/** SWITCH_URL, SWITCH_USER, SWITCH_PASSWORD, SWITCH_PORTS : le switch PoE des caméras. */
const parseSwitch = (env: NodeJS.ProcessEnv): Config['switchPoe'] => {
  const password = env.SWITCH_PASSWORD ?? ''
  if (!password) return null
  return { url: env.SWITCH_URL ?? 'http://192.168.1.33', user: env.SWITCH_USER ?? 'admin', password, ports: parsePorts(env.SWITCH_PORTS ?? '') }
}

/** SWITCH2_* : le deuxième switch, seulement s'il a une adresse et un mot de passe (pas d'adresse par défaut). */
const parseSwitch2 = (env: NodeJS.ProcessEnv): Config['switchPoe2'] => {
  const password = env.SWITCH2_PASSWORD ?? ''
  const url = env.SWITCH2_URL ?? ''
  if (!password || !url) return null
  return { url, user: env.SWITCH2_USER || 'admin', password, ports: parsePorts(env.SWITCH2_PORTS ?? ''), fingerprint: env.SWITCH2_FINGERPRINT ?? '' }
}

export const loadConfig = (env: NodeJS.ProcessEnv = process.env): Config => {
  const apiKey = env.API_KEY ?? ''
  if (apiKey.length < MIN_KEY_LENGTH) {
    throw new Error(`API_KEY absente ou trop courte (${MIN_KEY_LENGTH} caractères au moins) : l’API ne démarre pas.`)
  }
  const cert = env.TLS_CERT ?? ''
  const key = env.TLS_KEY ?? ''
  return {
    port: Number(env.PORT ?? 8080),
    webDir: resolve(env.WEB_DIR ?? './web'),
    dataDir: resolve(env.DATA_DIR ?? './data'),
    stateDir: resolve(env.STATE_DIR ?? './state'),
    apiKey,
    feederUrl: (env.FEEDER_URL ?? '').replace(/\/$/, ''),
    feederToken: env.FEEDER_TOKEN ?? '',
    go2rtcUrls: (env.GO2RTC_URLS ?? env.GO2RTC_URL ?? 'http://go2rtc:1984')
      .split(',')
      .map((url) => url.trim().replace(/\/$/, ''))
      .filter(Boolean),
    switchPoe: parseSwitch(env),
    switchPoe2: parseSwitch2(env),
    hue: env.HUE_APP_KEY && env.HUE_BRIDGE_IP ? { url: `http://${env.HUE_BRIDGE_IP}`, key: env.HUE_APP_KEY } : null,
    freebox: env.FREEBOX_APP_TOKEN
      ? { url: env.FREEBOX_URL || 'http://mafreebox.freebox.fr', appId: env.FREEBOX_APP_ID || 'fr.house.home', appToken: env.FREEBOX_APP_TOKEN.trim() }
      : null,
    acUnits: parseAcUnits(env.AC_UNITS ?? ''),
    cameraZooms: parseCameraZooms(env.CAMERA_ZOOMS ?? DEFAULT_CAMERA_ZOOMS, env),
    cameraSpotlights: parseCameraZooms(env.CAMERA_SPOTLIGHTS ?? DEFAULT_CAMERA_SPOTLIGHTS, env),
    shutters: parseShutters(env.SHUTTERS ?? DEFAULT_SHUTTERS),
    shuttersAuto: env.SHUTTERS_AUTO
      ? env.SHUTTERS_AUTO.split(',').map((id) => id.trim()).filter(Boolean)
      : parseShutters(env.SHUTTERS ?? DEFAULT_SHUTTERS).map((shutter) => shutter.id),
    shuttersEspUrl: env.SHUTTERS_ESP_URL ? env.SHUTTERS_ESP_URL.replace(/\/+$/, '') : null,
    shuttersServo: (env.SHUTTERS_SERVO ?? '2,5,6').split(',').map((id) => Number(id.trim())).filter((id) => Number.isInteger(id) && id > 0),
    plugMotionSensor: env.PLUG_MOTION_SENSOR ?? 'motion interieur',
    plugTemperatureSensor: env.PLUG_TEMPERATURE_SENSOR || env.PLUG_MOTION_SENSOR || 'motion interieur',
    housePosition: { latitude: Number(env.HOUSE_LATITUDE ?? 48.52), longitude: Number(env.HOUSE_LONGITUDE ?? 2.64) },
    plug: env.PLUG_HOST
      ? { host: env.PLUG_HOST, port: Number(env.PLUG_PORT ?? 9999), tapo: env.PLUG_TYPE === 'tapo' && env.TAPO_EMAIL && env.TAPO_PASSWORD ? { email: env.TAPO_EMAIL, password: env.TAPO_PASSWORD } : null }
      : null,
    rackPlug: env.TAPO_HOST && env.TAPO_EMAIL && env.TAPO_PASSWORD ? { host: env.TAPO_HOST, email: env.TAPO_EMAIL, password: env.TAPO_PASSWORD } : null,
    fridgePlug: env.FRIDGE_HOST && env.TAPO_EMAIL && env.TAPO_PASSWORD ? { host: env.FRIDGE_HOST, email: env.TAPO_EMAIL, password: env.TAPO_PASSWORD } : null,
    deskPlug: env.DESK_HOST && env.TAPO_EMAIL && env.TAPO_PASSWORD ? { host: env.DESK_HOST, email: env.TAPO_EMAIL, password: env.TAPO_PASSWORD } : null,
    mqttUrl: env.MQTT_URL ?? '',
    washerPlug: env.WASHER_HOST && env.TAPO_EMAIL && env.TAPO_PASSWORD ? { host: env.WASHER_HOST, email: env.TAPO_EMAIL, password: env.TAPO_PASSWORD } : null,
    cast: parseCast(env),
    alarm: parseAlarm(env),
    telegram: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID ? { token: env.TELEGRAM_BOT_TOKEN, chatId: env.TELEGRAM_CHAT_ID } : null,
    recorderUrl: env.RECORDER_URL ? env.RECORDER_URL.replace(/\/+$/, '') : null,
    tls: cert && key && existsSync(cert) && existsSync(key) ? { cert, key } : null,
    caCert: env.CA_CERT ?? '',
    syncUrl: env.SYNC_URL ? env.SYNC_URL.replace(/\/+$/, '') : '',
    syncServername: env.SYNC_SERVERNAME ?? 'localhost',
    lanKey: env.LAN_KEY ?? '',
    claudeKey: env.CLAUDE_KEY ?? '',
    lanHost: env.LAN_HOST || 'chezmatou.local',
    lanIpv6Prefixes: (env.LAN_IPV6_PREFIXES ?? '')
      .split(',')
      .map((prefix) => prefix.trim())
      .filter((prefix) => prefix !== ''),
  }
}
