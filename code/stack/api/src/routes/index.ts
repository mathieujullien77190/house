// Toutes les routes : welcome et logout sans clé, le reste derrière requireKey (clé ou session).
import { Router } from 'express'
import type { BackupFiles } from '../lib/backupFiles.ts'
import type { SavedClipsStore } from '../lib/savedClipsStore.ts'
import type { CablesStore } from '../lib/cablesStore.ts'
import type { MarkersStore } from '../lib/markersStore.ts'
import type { ZonesStore } from '../lib/zonesStore.ts'
import { createRequireKey } from '../middleware/requireKey.ts'
import { createClaudeKey } from '../middleware/claudeKey.ts'
import { createSessions } from '../middleware/session.ts'
import type { CamerasService } from '../services/camerasService.ts'
import type { EventsService } from '../services/eventsService.ts'
import type { HeatingService } from '../services/heatingService.ts'
import type { HueService } from '../services/hueService.ts'
import type { PlugService } from '../services/plugService.ts'
import type { TapoClient, TapoSwitchClient } from '../lib/tapoClient.ts'
import type { AcService } from '../services/acService.ts'
import type { ZoomService } from '../services/zoomService.ts'
import type { SpotlightService } from '../services/spotlightService.ts'
import type { ShuttersService } from '../services/shuttersService.ts'
import type { ShuttersAuto } from '../services/shuttersAutoService.ts'
import type { BoxService } from '../services/boxService.ts'
import type { BoxRepository } from '../repositories/boxRepository.ts'
import type { PoeService } from '../services/poeService.ts'
import type { LiveService } from '../services/liveService.ts'
import type { SnapshotsService } from '../services/snapshotsService.ts'
import { authRouter } from './auth.ts'
import { camerasRouter } from './cameras.ts'
import { caRouter } from './ca.ts'
import { eventsRouter } from './events.ts'
import { hueRouter } from './hue.ts'
import { liveRouter } from './live.ts'
import type { LiveViewers } from '../services/liveViewersService.ts'
import { boxRouter } from './box.ts'
import { plugRouter } from './plug.ts'
import { rackRouter } from './rack.ts'
import { fridgeRouter } from './fridge.ts'
import { deskRouter } from './desk.ts'
import { washerRouter } from './washer.ts'
import { zigbeeRouter } from './zigbee.ts'
import type { ZigbeeService } from '../services/zigbeeService.ts'
import { acRouter } from './ac.ts'
import { zoomRouter } from './zoom.ts'
import { castRouter } from './cast.ts'
import { alarmsRouter } from './alarms.ts'
import type { AlarmService } from '../services/alarmService.ts'
import type { CastService } from '../services/castService.ts'
import { spotlightRouter } from './spotlight.ts'
import { shuttersRouter } from './shutters.ts'
import { poeRouter } from './poe.ts'
import { snapshotsRouter } from './snapshots.ts'
import { welcomeRouter } from './welcome.ts'
import { recordRouter } from './record.ts'
import { cablesRouter } from './cables.ts'
import { markersRouter } from './markers.ts'
import { zonesRouter } from './zones.ts'
import { aiRouter } from './ai.ts'
import { automationsRouter } from './automations.ts'
import type { AcScheduleService } from '../services/acScheduleService.ts'
import type { AcOutdoorService } from '../services/acOutdoorService.ts'
import type { Intrusion } from '../services/intrusionService.ts'
import type { MotionIntrusion } from '../services/motionIntrusionService.ts'
import { motionIntrusionRouter } from './motionIntrusion.ts'
import type { CarAbsence } from '../services/carAbsenceService.ts'
import type { Absence } from '../services/absenceService.ts'
import type { AntiTheft } from '../services/antiTheftService.ts'
import type { NightClub } from '../services/nightClubService.ts'
import { nightClubRouter } from './nightClub.ts'
import type { WifiGuard } from '../services/wifiGuardService.ts'
import type { Vacation } from '../services/vacationService.ts'
import type { ClaudeAutomationsStore } from '../lib/claudeAutomations.ts'
import { alertOf, isHouseholdClip } from '../lib/aiAlerts.ts'
import { recapsRouter } from './recaps.ts'
import type { RecapStore } from '../lib/recapStore.ts'
import type { AiChatStore } from '../lib/aiChatStore.ts'
import { docsRouter } from '../openapi/docs.ts'
import { guestLanRouter } from './guestLan.ts'
import { lanRouter, type LanDeps } from './lan.ts'

export interface Services {
  cameras: CamerasService
  events: EventsService
  snapshots: SnapshotsService
  live: LiveService
  /** Les directs ouverts par caméra (`/stream`, `/lan/stream`), pour le retour du zoom à ×1 quand personne ne regarde ; absent : rien n'est compté. */
  viewers?: LiveViewers
  /** Null quand aucun pont Hue n'est configuré. */
  hue: HueService | null
  /** Null quand aucune prise connectée n'est configurée. */
  plug: PlugService | null
  /** L'adresse de la prise connectée, pour la montrer parmi les appareils du réseau ; absente sans PLUG_HOST. */
  plugHost?: string
  /** La prise Tapo de la baie réseau (mesure seule) ; null ou absente sans TAPO_*. */
  rack?: TapoClient | null
  /** La prise Tapo du frigo (mesure, et allumer / éteindre) ; null ou absente sans FRIDGE_HOST. */
  fridge?: TapoSwitchClient | null
  /** La prise Tapo du bureau (mesure seule) ; null ou absente sans DESK_HOST. */
  desk?: TapoClient | null
  /** La prise Tapo de la machine à laver (mesure seule) ; null ou absente sans WASHER_HOST. */
  washer?: TapoClient | null
  /** Les climatisations Mitsubishi ; null sans AC_UNITS. */
  ac: AcService | null
  /** Le zoom optique des caméras qui en ont un ; null sans caméra à zoom configurée (les routes répondent 404). */
  zoom: ZoomService | null
  /** Le projecteur des caméras qui en ont un ; null sans caméra configurée (liste vide, 404 à la commande). */
  spotlight?: SpotlightService | null
  /** La diffusion sur la télé ; null ou absente sans CAST_HOST (503). */
  cast?: CastService | null
  /** Les alarmes de l'enceinte Google Home ; null ou absentes : `/alarms` répond 503. */
  alarms?: AlarmService | null
  /** Les volets roulants ; null sans volets configurés. */
  shutters: ShuttersService | null
  /** L'action automatique des volets (lever et coucher du soleil) ; null sans volets. */
  shuttersAuto: ShuttersAuto | null
  /** La Freebox ; null sans FREEBOX_APP_TOKEN (GET /box répond alors configured: false). */
  box: BoxService | null
  /** Le surveillant des appareils inconnus de la box ; null sans FREEBOX_APP_TOKEN. */
  boxRepository: BoxRepository | null
  /** Le chauffage automatique de la prise et son journal ; null sans prise. */
  heating: HeatingService | null
  /** Null quand aucun switch n'est configuré. */
  poe: PoeService | null
  files: BackupFiles
  /** Les zones de surveillance du mouvement, une par caméra. */
  zones: ZonesStore
  /** Les repères de caméras posés sur l'image de chaque caméra (une icône de caméra par autre caméra, déplaçable). */
  markers: MarkersStore
  /** Les câbles dessinés dans la vue 3D de Home (mode édition) ; absent : `/cables` n'existe pas. */
  cables?: CablesStore
  /** L'adresse de l'enregistreur (motion), ou null : /record répond 503. */
  recorderUrl: string | null
  /** La liste des clips sauvegardés (un clip enregistré à la main en fait partie d'office). */
  savedClips: SavedClipsStore
  /** La conversation de l'onglet IA (document `ai-chat`) ; absente : `/ai` répond 503. */
  aiChat?: AiChatStore | null
  /** Les récaps de la nuit et de la journée (document `ai-recaps`) ; absents : `/recaps` répond 503. */
  recaps?: RecapStore | null
  /** Les clims programmées (`ac-schedule`) ; absentes : `/ac/schedule` répond 503. */
  acSchedule?: AcScheduleService | null
  /** La règle de la clim du salon selon le dehors (`ac-outdoor`) ; absente : `/ac/outdoor-rule` répond 503. */
  acOutdoor?: AcOutdoorService | null
  vacation?: Vacation | null
  antiTheft?: AntiTheft | null
  nightClub?: NightClub | null
  wifiGuard?: WifiGuard | null
  zigbee?: ZigbeeService | null
  absence?: Absence | null
  carAbsence?: CarAbsence | null
  intrusion?: Intrusion | null
  motionIntrusion?: MotionIntrusion | null
  /** Les interrupteurs des récaps et des alertes de Claude (`claude-automations`). */
  claudeAutomations?: ClaudeAutomationsStore | null
}

/** Les chemins derrière la clé ; tout le reste (welcome, logout, le certificat public, les fichiers de la WebApp) est public. */
export const SECURED_PATHS = [
  '/auth',
  '/direct',
  '/image',
  '/events',
  '/clips',
  '/snapshots',
  '/snapshot',
  '/stream',
  '/frame',
  '/audio',
  '/poe',
  '/cameras',
  '/cast',
  '/alarms',
  '/spotlights',
  '/plug',
  '/rack',
  '/fridge',
  '/desk',
  '/washer',
  '/zigbee',
  '/shutters',
  '/ac',
  '/vacation',
  '/anti-theft',
  '/nightclub',
  '/absence',
  '/intrusion',
  '/box',
  '/hue',
  '/zones',
  '/markers',
  '/cables',
  '/record',
  '/guest-lan',
  '/ai',
  '/recaps',
  '/openapi.json',
  '/docs',
]

/** Sans configuration : toutes les routes `/lan` sont montées mais répondent 503 (pas de LAN_KEY). */
export const NO_LAN: LanDeps = {
  key: '',
  prefixes: [],
  host: 'chezmatou.local',
  port: 8080,
  doc: {
    read: () => {
      throw Object.assign(new Error('document lan-access absent'), { code: 'ENOENT' })
    },
    write: () => undefined,
  },
}

export const createRoutes = (apiKey: string, services: Services, caCert = '', lan: LanDeps = NO_LAN, claudeKey = ''): Router => {
  const router = Router()
  router.use(welcomeRouter())
  router.use(caRouter(caCert))
  const sessions = createSessions(apiKey)
  // La clé du Claude du mini PC (CLAUDE_KEY) : quelques routes seulement (`middleware/claudeKey.ts`) ; sans son en-tête, la clé de la WebApp.
  router.use(SECURED_PATHS, createClaudeKey(claudeKey, createRequireKey(apiKey, sessions)))
  router.use(authRouter(sessions))
  router.use(docsRouter())
  router.use(camerasRouter(services.cameras))
  // Un clip où le scan voit un humain, un autre animal ou quelque chose d'inhabituel (pas un chat ni un oiseau) : une alerte dans le chat IA (une alerte ratée ne gêne jamais le marquage).
  const aiChat = services.aiChat ?? null
  // L'absence et le mode vacances, pour taire les humains vus quand on est là (`isHouseholdClip`).
  const awayStates = (): { active: boolean; since: number | null }[] => {
    const absence = services.absence?.get()
    const vacation = services.vacation?.get()
    return [...(absence ? [{ active: absence.away, since: absence.since }] : []), ...(vacation ? [{ active: vacation.enabled, since: vacation.since }] : [])]
  }
  router.use(
    eventsRouter(services.events, services.files, (id, kind, note) => {
      const text = alertOf(id, kind, note)
      if (!aiChat || !text || services.claudeAutomations?.get().alerts === false || isHouseholdClip(id, kind, awayStates())) return
      try {
        aiChat.notify(text)
      } catch {
        // Conversation illisible : pas d'alerte, le clip reste repéré.
      }
    }, () => services.claudeAutomations?.get().emptyClips !== false),
  )
  router.use(snapshotsRouter(services.snapshots, services.files))
  router.use(liveRouter(services.live, services.viewers))
  router.use(poeRouter(services.poe))
  router.use(zoomRouter(services.zoom))
  router.use(castRouter(services.cast ?? null))
  router.use(alarmsRouter(services.alarms ?? null))
  router.use(spotlightRouter(services.spotlight ?? null))
  router.use(plugRouter(services.plug, services.heating))
  router.use(rackRouter(services.rack ?? null))
  router.use(fridgeRouter(services.fridge ?? null))
  router.use(deskRouter(services.desk ?? null))
  router.use(washerRouter(services.washer ?? null))
  router.use(zigbeeRouter(services.zigbee ?? null))
  router.use(motionIntrusionRouter(services.motionIntrusion ?? null))
  router.use(nightClubRouter(services.nightClub ?? null))
  router.use(automationsRouter(services.acSchedule ?? null, services.claudeAutomations ?? null, services.acOutdoor ?? null, services.vacation ?? null, services.antiTheft ?? null, services.absence ?? null, services.carAbsence ?? null, services.intrusion ?? null, services.wifiGuard ?? null))
  router.use(acRouter(services.ac))
  router.use(shuttersRouter(services.shutters, services.shuttersAuto))
  router.use(boxRouter(services.box, services.boxRepository, services.plug && services.plugHost ? { host: services.plugHost, get: services.plug.get } : null, services.wifiGuard ?? null))
  router.use(hueRouter(services.hue))
  router.use(zonesRouter(services.zones))
  router.use(markersRouter(services.markers))
  if (services.cables) router.use(cablesRouter(services.cables))
  router.use(recordRouter(services.recorderUrl, services.savedClips))
  router.use(aiRouter(services.aiChat ?? null, services.recaps ?? null))
  router.use(recapsRouter(services.recaps ?? null))
  // La page invité du réseau : sa propre garde (réseau local + LAN_KEY, `middleware/lanGuard.ts`), pas la clé de la WebApp ; seule `/guest-lan/link` (qui rend la clé de la page) est derrière celle-ci.
  router.use(guestLanRouter(lan.key, lan.doc, lan.host, lan.port))
  router.use(lanRouter({ hue: services.hue, shutters: services.shutters, ac: services.ac, live: services.live, viewers: services.viewers, cameras: services.cameras }, lan))
  return router
}
