// L'application Express : les services JSON derrière la clé, la WebApp en statique, les erreurs en JSON.
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import express, { type Express } from 'express'
import type { Config } from './config.ts'
import { openDatabase } from './db/database.ts'
import { createBackupFiles } from './lib/backupFiles.ts'
import { errorHandler, notFound } from './middleware/errorHandler.ts'
import { createCamerasRepository } from './repositories/camerasRepository.ts'
import { createEventsRepository } from './repositories/eventsRepository.ts'
import { createSnapshotsRepository } from './repositories/snapshotsRepository.ts'
import { createRoutes } from './routes/index.ts'
import { createCastClient } from './lib/castClient.ts'
import { createCastRecorder } from './lib/castHls.ts'
import { createCastMedia } from './lib/castMedia.ts'
import { createCastService } from './services/castService.ts'
import { createAlarms } from './services/alarmService.ts'
import { soundOf } from './lib/alarmSounds.ts'
import { createCamerasService } from './services/camerasService.ts'
import { createEventsService } from './services/eventsService.ts'
import { createHueClient, type HueClient } from './lib/hueClient.ts'
import { createPositionsStore } from './lib/positionsStore.ts'
import { createPausedRulesStore } from './lib/pausedRulesStore.ts'
import { createCablesStore } from './lib/cablesStore.ts'
import { createMarkersStore } from './lib/markersStore.ts'
import { createZonesStore } from './lib/zonesStore.ts'
import { createClipNamesStore } from './lib/clipNamesStore.ts'
import { createClipReadStore } from './lib/clipReadStore.ts'
import { createClipNotesStore } from './lib/clipNotesStore.ts'
import { createClaudeClipsStore } from './lib/claudeClipsStore.ts'
import { createClaudeEmptyClips } from './lib/claudeEmptyClips.ts'
import { createClaudeCheckedStore } from './lib/claudeCheckedStore.ts'
import { createClaudeScanLog } from './lib/claudeScanLog.ts'
import { createAiChatStore } from './lib/aiChatStore.ts'
import { createTelegramSender } from './lib/telegram.ts'
import { createRecapStore } from './lib/recapStore.ts'
import { createClaudeAutomations } from './lib/claudeAutomations.ts'
import { createIntrusion } from './services/intrusionService.ts'
import { createCarAbsence } from './services/carAbsenceService.ts'
import { absenceMessage, createAbsence } from './services/absenceService.ts'
import { createAntiTheft } from './services/antiTheftService.ts'
import { createNightClub } from './services/nightClubService.ts'
import { createMotionIntrusion } from './services/motionIntrusionService.ts'
import { createPerrucheLamp } from './services/perrucheLampService.ts'
import { createEntrance } from './services/entranceService.ts'
import { createVacation } from './services/vacationService.ts'
import { createVacationLights } from './services/vacationLightsService.ts'
import { createAcSchedule } from './services/acScheduleService.ts'
import { createAcOutdoor, OUTDOOR_UNIT } from './services/acOutdoorService.ts'
import { createSavedClipsStore } from './lib/savedClipsStore.ts'
import { createKasaClient } from './lib/kasaClient.ts'
import { createSwitchClient } from './lib/switchClient.ts'
import { createHueService, toSensors } from './services/hueService.ts'
import { createHeatingService, createRecorder, type TemperatureSource } from './services/heatingService.ts'
import { createHeatingLog } from './lib/heatingLog.ts'
import { createDocStore } from './lib/docStore.ts'
import { createJournalPost } from './lib/journalClient.ts'
import { createHeatingSettings } from './lib/heatingSettings.ts'
import { createPlugService, type MotionSource } from './services/plugService.ts'
import { createTapoClient, createTapoPlugClient, createTapoSwitchClient } from './lib/tapoClient.ts'
import { createEspSomfyDriver, createMockDriver } from './lib/shutterDriver.ts'
import { createRoutingDriver, createServoDriver } from './lib/servoDriver.ts'
import { readServoConfig } from './lib/servoConfig.ts'
import { createShutterLog } from './lib/shutterLog.ts'
import { createMitsubishiClient } from './lib/mitsubishiClient.ts'
import { createAcService } from './services/acService.ts'
import { createReolinkClient } from './lib/reolinkClient.ts'
import { createZoomService } from './services/zoomService.ts'
import { createSpotlightService } from './services/spotlightService.ts'
import { createRecorderPause, createZoomPause } from './services/zoomPauseService.ts'
import { createZoomIdle } from './services/zoomIdleService.ts'
import { createLiveViewers } from './services/liveViewersService.ts'
import { createShuttersService } from './services/shuttersService.ts'
import { createShutterAutoStore } from './lib/shutterAutoStore.ts'
import { createShuttersAuto } from './services/shuttersAutoService.ts'
import { createBoxService } from './services/boxService.ts'
import { createBoxRepository } from './repositories/boxRepository.ts'
import { createFreeboxClient } from './lib/freebox.ts'
import { createWifiGuard, wifiBlockedMessage } from './services/wifiGuardService.ts'
import { createPoeService } from './services/poeService.ts'
import { createZigbeeBus } from './lib/zigbeeBus.ts'
import { createGateNotice, createZigbeeService, openingMessage } from './services/zigbeeService.ts'
import { CAMERA_ORDER } from './lib/cameraOrder.ts'
import { createLiveService, type LiveService } from './services/liveService.ts'
import { createSnapshotsService } from './services/snapshotsService.ts'

/** Les caméras que l'utilisateur peut couper : le salon n'est allumé que si l'interrupteur « Détection d'intrusion » l'est (`services/poeService.ts`, `wanted`). */
export const cameraWanted = (detection: { get: () => { enabled: boolean } }): Record<string, () => boolean> => ({ salon: () => detection.get().enabled })

/** Le détecteur qui éteint la prise : son état de mouvement, lu chez le pont (null si le détecteur manque). */
export const createMotionSource = (hueClient: HueClient, sensorName: string): MotionSource => ({
  presence: async (): Promise<boolean | null> => {
    const found = Object.values(await hueClient.sensors()).find((sensor) => sensor.type === 'ZLLPresence' && sensor.name === sensorName)
    return found?.state.presence ?? null
  },
})

/** Une image JPEG de la caméra du portail (l'allée) ; null si la caméra ne répond pas. */
export const createPortalFrame =
  (live: Pick<LiveService, 'frame'>, timeoutMs = 10_000) =>
  async (): Promise<Buffer | null> => {
    const upstream = await live.frame('portail', AbortSignal.timeout(timeoutMs))
    return upstream?.status === 200 && upstream.body ? Buffer.from(await new Response(upstream.body).arrayBuffer()) : null
  }

/** La température du détecteur de la volière, lue chez le pont (null si le détecteur manque ou ne la donne pas). */
export const createTemperatureSource = (hueClient: HueClient, sensorName: string): TemperatureSource => ({
  read: async (): Promise<number | null> => toSensors(await hueClient.sensors()).find((sensor) => sensor.name === sensorName)?.temperature ?? null,
})

export const createApp = (config: Config): Express => {
  const db = openDatabase(`${config.dataDir}/events.db`)
  const cameras = createCamerasRepository(db)
  const hueClient = config.hue ? createHueClient(config.hue) : null
  const motion = hueClient ? createMotionSource(hueClient, config.plugMotionSensor) : null
  const live = createLiveService(config.go2rtcUrls, cameras)
  const savedClips = createSavedClipsStore(createDocStore(db, 'saved-clips'))
  const clipNotes = createClipNotesStore(createDocStore(db, 'clip-notes'))
  const clipNames = createClipNamesStore(createDocStore(db, 'clip-names'))
  const journalPost = createJournalPost(
    config.syncUrl && config.caCert && existsSync(config.caCert) ? { url: config.syncUrl, key: config.apiKey, ca: readFileSync(config.caCert, 'utf8'), servername: config.syncServername } : null,
    (message) => console.error(message),
  )
  const heatingLog = createHeatingLog(journalPost, db)
  const heatingSettings = createHeatingSettings(createDocStore(db, 'heating'))
  const plug = config.plug
    ? createPlugService(config.plug.tapo ? createTapoPlugClient({ host: config.plug.host, ...config.plug.tapo }) : createKasaClient(config.plug), { motion, doc: createDocStore(db, 'plug-guard'), record: createRecorder(heatingLog), onAutoCut: heatingSettings.disable })
    : null
  // Les climatisations Mitsubishi : le module Wi-Fi de chaque unité (AC_UNITS) ; sans unité, /ac répond 503.
  const ac = config.acUnits.length > 0 ? createAcService({ units: config.acUnits, client: createMitsubishiClient() }) : null
  // Les volets : le pilote réel (ESP32) si SHUTTERS_ESP_URL est donné, sinon la simulation (rien n'est envoyé).
  const shutters =
    config.shutters.length > 0
      ? createShuttersService({
          shutters: config.shutters,
          driver: createRoutingDriver(
            config.shuttersEspUrl ? createEspSomfyDriver(config.shuttersEspUrl) : createMockDriver(),
            createServoDriver({ readConfig: () => readServoConfig(servosDoc) }),
            config.shuttersServo,
          ),
          log: createShutterLog(journalPost, db),
        })
      : null
  // L'action automatique de certains volets : ouvrir au lever du soleil, fermer à son coucher (activable volet par volet).
  const shuttersAuto = shutters
    ? createShuttersAuto({
        ids: config.shuttersAuto.filter((id) => config.shutters.some((shutter) => shutter.id === id)),
        shutters,
        store: createShutterAutoStore(createDocStore(db, 'shutters-auto')),
        position: config.housePosition,
      })
    : null
  const servosDoc = createDocStore(db, 'servos')
  const box = config.freebox ? createBoxService(createFreeboxClient(config.freebox)) : null
  // Les appareils de la box : House Sync les surveille et les range dans la base, l'API les lit (et écrit les ajouts à la maison faits par l'utilisateur).
  const boxRepository = box ? createBoxRepository(db) : null
  // « Bloquer les nouveaux appareils » (coupé par défaut) : un tour toutes les 5 s.
  // Les messages de la maison (pas les réponses aux questions) vont dans le chat, et aussi sur Telegram quand un bot est configuré.
  const chat = createAiChatStore(createDocStore(db, 'ai-chat'))
  const telegram = config.telegram ? createTelegramSender(config.telegram) : null
  const aiChat: typeof chat = {
    ...chat,
    notify: (text) => {
      const message = chat.notify(text)
      void telegram?.(text)
      return message
    },
  }
  // Une conversation illisible ne gêne rien : pas de message.
  const announce = (text: string): void => {
    try {
      aiChat.notify(text)
    } catch {
      // Rien.
    }
  }
  const wifiGuard =
    box && boxRepository
      ? createWifiGuard({
          box,
          repo: boxRepository,
          store: createDocStore(db, 'wifi-guard'),
          onBlock: (device) => announce(wifiBlockedMessage(device)),
        })
      : null
  wifiGuard?.start()
  // Le zoom optique : tant qu'une caméra n'est pas au grand angle, l'enregistreur (RECORDER_URL) met ses analyses en pause ; un tour au démarrage puis chaque minute le lui redit.
  const reolink = createReolinkClient()
  const zoomPause =
    config.cameraZooms.length > 0 && config.recorderUrl
      ? createZoomPause({
          cameras: config.cameraZooms,
          read: reolink.getZoom,
          push: createRecorderPause(config.recorderUrl),
        })
      : null
  zoomPause?.start()
  // Les directs ouverts par caméra ; le zoom d'une caméra que personne ne regarde depuis 5 min revient au grand angle (tour toutes les 30 s).
  const viewers = createLiveViewers()
  const zoom = config.cameraZooms.length > 0 ? createZoomService({ cameras: config.cameraZooms, client: reolink, pause: zoomPause, onSet: (camera) => zoomIdle?.onSet(camera) }) : null
  const zoomIdle = zoom ? createZoomIdle({ cameras: config.cameraZooms.map(({ camera }) => camera), zoom, viewers }) : null
  zoomIdle?.start()
  // Les clims programmées (les chambres de 8 h à 10 h par défaut, onglet Automatisations) : un tour toutes les 30 s.
  const acSchedule = ac ? createAcSchedule({ ac, store: createDocStore(db, 'ac-schedule') }) : null
  acSchedule?.start()
  // La pompe à chaleur du salon selon la température du dehors (seulement si l'unité « salon » existe).
  const acOutdoor = ac && config.acUnits.some((unit) => unit.id === OUTDOOR_UNIT) ? createAcOutdoor({ ac, store: createDocStore(db, 'ac-outdoor') }) : null
  acOutdoor?.start()
  // La télé (Chromecast) : sans CAST_HOST et CAST_MEDIA_HOST, /cast répond 503 et aucun serveur de vidéo n'est ouvert.
  const cast = config.cast
    ? createCastService({ client: createCastClient({ host: config.cast.host }), record: createCastRecorder({ sourceOf: live.videoUrl }), hasCamera: live.hasStream, mediaUrl: `http://${config.cast.mediaHost}:${config.cast.mediaPort}`, viewers })
    : null
  // Les alarmes de l'enceinte Google Home : le planning se règle toujours ; sans ALARM_HOST et CAST_MEDIA_HOST, rien ne sonne.
  const alarms = createAlarms({
    // Au lancement, l'enceinte a 15 s pour répondre (45 s pour la télé) : une page qui attend ne reste pas bloquée.
    client: config.alarm ? createCastClient({ host: config.alarm.host, timeoutMs: 15_000 }) : null,
    store: createDocStore(db, 'alarms'),
    mediaUrl: config.alarm ? `http://${config.alarm.mediaHost}:${config.alarm.mediaPort}` : '',
  })
  alarms.start()
  const hueService = hueClient ? createHueService(hueClient, createPositionsStore(createDocStore(db, 'lights-positions')), createPausedRulesStore(createDocStore(db, 'hue-paused-rules')), (target) => journalPost('lights', { target })) : null
  // Le bouton « Intrusion » de Home : alarme sur l'enceinte et lampes allumées à fond (jamais la volière).
  const spotlight = config.cameraSpotlights.length > 0 ? createSpotlightService({ cameras: config.cameraSpotlights, client: reolink }) : null
  const intrusion = createIntrusion({ hue: hueClient, alarms, spotlights: spotlight, store: createDocStore(db, 'intrusion-alert') })
  // Ses ordres sont annoncés à House Sync comme les autres : le journal des lampes les reconnaît (sinon « origine inconnue »).
  const announcedHue: HueClient | null = hueClient && {
    ...hueClient,
    setLight: (id, body) => {
      journalPost('lights', { target: `/lights/${id}` })
      return hueClient.setLight(id, body)
    },
  }
  const entrance = announcedHue ? createEntrance({ hue: announcedHue, spotlights: spotlight, store: createDocStore(db, 'entrance'), held: () => intrusion.get().active, stillOpen: () => zigbee?.get().openings.filter((opening) => opening.open === true).map((opening) => opening.id) ?? [] }) : null
  entrance?.start()
  // Interrupteur « détection d'intrusion » : un mouvement vu par la caméra du salon lance l'intrusion (alarme et lampes, comme le bouton de Home).
  const motionIntrusion = createMotionIntrusion({ db, store: createDocStore(db, 'motion-intrusion'), intrusion })
  // Une intrusion interrompue par un redémarrage : les lampes et projecteurs repris comme avant.
  void intrusion.recover()
  motionIntrusion.start()
  // La lampe Perruche suit le soleil (montée avant le lever, descente après le coucher) et le détecteur de la cage n'est activé que lampe éteinte.
  createPerrucheLamp({
    hue: hueClient,
    automations: hueService,
    store: createDocStore(db, 'perruche-lamp'),
    position: config.housePosition,
  }).start()
  // La détection suit la maison : activée quand « Je pars » ou le mode vacances est actif, coupée quand les deux sont coupés.
  const syncDetection = (): void => void motionIntrusion.setEnabled(absence.get().away || vacation.get().enabled)
  // L'absence : « Je pars » éteint les lumières et clims allumées (jamais la volière), « Je reviens » les remet.
  // Chaque départ et retour (bouton ou voiture) laisse aussi un message dans le chat (une conversation illisible ne gêne rien).
  const notifyAbsence = (): void => {
    announce(absenceMessage(absence.get().away))
  }
  const absence = createAbsence({
    store: createDocStore(db, 'absence'),
    ac,
    hue: hueService,
    onChange: () => {
      syncDetection()
      notifyAbsence()
    },
  })
  // « Départ en voiture » : la caméra du portail voit la voiture quitter l'allée (comparaison d'image, sans IA) ; active « Je pars » (son retour ne commande rien).
  const carAbsence = createCarAbsence({
    store: createDocStore(db, 'car-absence'),
    absence,
    frame: createPortalFrame(live),
  })
  carAbsence.start()
  const antiTheft = createAntiTheft(createDocStore(db, 'anti-theft'))
  // Le mode vacances : règle les automatisations des clims, des lumières et des volets (jamais ce qui touche la volière), sans commander d'appareil.
  const vacation = createVacation({ store: createDocStore(db, 'vacation'), alarms, acSchedule, acOutdoor, hue: hueService, shuttersAuto, onChange: () => syncDetection() })
  // La présence simulée de l'anti-voleur (un interrupteur de l'onglet Automatisations, indépendant du mode vacances) : cuisine, salle de bain et chambre Matou s'allument à heures de soleil.
  createVacationLights({ hue: hueService, position: config.housePosition, antiTheft }).start()
  // Les détecteurs d'ouverture (clé Zigbee) : une ouverture pendant une absence laisse un message dans le chat (et sur Telegram).
  const gateNotice = createGateNotice()
  const zigbeeBus = config.mqttUrl ? createZigbeeBus(config.mqttUrl) : null
  const zigbee = zigbeeBus
    ? createZigbeeService({
        bus: zigbeeBus,
        store: createDocStore(db, 'zigbee'),
        away: () => absence.get().away || vacation.get().enabled,
        awaySince: () => {
          const since = absence.get().away ? absence.get().since : vacation.get().enabled ? vacation.get().since : null
          return since === null ? null : since * 1000
        },
        onChange: (entry) => journalPost('openings', entry),
        // Une ouverture pendant une absence : message, et l'intrusion comme par le bouton de Home (muette si la détection est réglée ainsi).
        onAlert: (opening, at) => {
          announce(openingMessage(opening, at))
          if (!intrusion.get().active) intrusion.start({ siren: motionIntrusion.get().siren }).catch((error: unknown) => console.error('intrusion', String(error)))
        },
        // Portail, portillon ou porte ouverts la nuit : l'entrée s'allume ; une porte refermée l'éteint 2 minutes après (`entranceService`).
        onOpen: (id) => {
          // En absence, c'est l'intrusion qui prend les lampes.
          if (absence.get().away || vacation.get().enabled) return
          const notice = gateNotice(id)
          if (notice) announce(notice)
          entrance?.welcome(id).catch((error: unknown) => console.error('entrance', String(error)))
        },
        onClose: (id) => {
          entrance?.farewell(id).catch((error: unknown) => console.error('entrance', String(error)))
        },
      })
    : null
  const services = {
    zigbee,
    cast,
    alarms,
    cameras: createCamerasService(cameras, (camera) => zoomPause?.paused(camera) ?? false),
    events: createEventsService(createEventsRepository(db), savedClips, clipNotes, clipNames, createClipReadStore(createDocStore(db, 'clip-read')), createClaudeClipsStore(createDocStore(db, 'claude-clips')), createClaudeEmptyClips(createDocStore(db, 'claude-empty-clips')), createClaudeCheckedStore(createDocStore(db, 'claude-checked')), createClaudeScanLog(createDocStore(db, 'claude-scan-log'))),
    snapshots: createSnapshotsService(createSnapshotsRepository(db)),
    live,
    viewers,
    files: createBackupFiles(config.dataDir),
    zones: createZonesStore(createDocStore(db, 'zones')),
    markers: createMarkersStore(createDocStore(db, 'markers')),
    cables: createCablesStore(createDocStore(db, 'cables')),
    recorderUrl: config.recorderUrl,
    savedClips,
    aiChat,
    recaps: createRecapStore(createDocStore(db, 'ai-recaps')),
    acSchedule,
    acOutdoor,
    claudeAutomations: createClaudeAutomations(createDocStore(db, 'claude-automations')),
    hue: hueService,
    vacation,
    antiTheft,
    nightClub: hueClient ? createNightClub(hueClient) : null,
    absence,
    carAbsence,
    intrusion,
    motionIntrusion,
    plug,
    plugHost: config.plug?.host,
    // La prise Tapo de la baie réseau : mesure seule ; sans TAPO_*, /rack répond 503.
    rack: config.rackPlug ? createTapoClient(config.rackPlug) : null,
    // La prise Tapo du frigo : mesure, et allumer / éteindre (bouton du groupe Vacances) ; sans FRIDGE_HOST, /fridge répond 503.
    fridge: config.fridgePlug ? createTapoSwitchClient(config.fridgePlug) : null,
    // La prise Tapo du bureau (PC fixe, écrans, ESP32) : mesure seule ; sans DESK_HOST, /desk répond 503.
    desk: config.deskPlug ? createTapoClient(config.deskPlug) : null,
    // La prise Tapo de la machine à laver : mesure seule ; sans WASHER_HOST, /washer répond 503.
    washer: config.washerPlug ? createTapoClient(config.washerPlug) : null,
    ac,
    // Le zoom optique des caméras qui en ont un (CAMERA_ZOOMS) ; aucune : /cameras/<nom>/zoom répond 404.
    zoom,
    // Le projecteur des caméras qui en ont un (CAMERA_SPOTLIGHTS), commandé depuis l'onglet Lumière.
    spotlight,
    shutters,
    shuttersAuto,
    heating: plug
      ? createHeatingService({
          plug,
          settings: heatingSettings,
          log: heatingLog,
          temperature: hueClient ? createTemperatureSource(hueClient, config.plugTemperatureSensor) : null,
          position: config.housePosition,
        })
      : null,
    box,
    boxRepository,
    wifiGuard,
    poe: config.switchPoe
      ? createPoeService(
          createSwitchClient(config.switchPoe),
          config.switchPoe.ports,
          live.baseOf,
          config.switchPoe2 ? [{ client: createSwitchClient(config.switchPoe2), ports: config.switchPoe2.ports }] : [],
          CAMERA_ORDER,
          config.feederUrl ? { salon: `${config.feederUrl}/?k=${encodeURIComponent(config.feederToken)}` } : {},
          cameraWanted(motionIntrusion),
        )
      : null,
  }

  const app = express()
  app.disable('x-powered-by')
  // Le relais HTTP/2 de server.ts écrit l'adresse du client (X-Forwarded-For) : crue seulement venant de 127.0.0.1.
  app.set('trust proxy', 'loopback')
  // La base reste accessible à qui assemble l'application (les tests la ferment pour supprimer leurs dossiers temporaires).
  app.locals.database = db
  app.locals.zigbeeBus = zigbeeBus
  // Le gestionnaire du serveur HTTP à part de la vidéo pour la télé (ouvert par index.ts), absent sans télé.
  // Il sert aussi les sons des alarmes à l'enceinte : ouvert dès qu'il y a une télé ou une enceinte.
  if (config.cast || config.alarm) {
    app.locals.castMedia = createCastMedia({
      allowedHost: config.cast?.host ?? null,
      cast,
      alarm: config.alarm ? { host: config.alarm.host, sound: soundOf } : undefined,
    })
  }
  app.use(createRoutes(config.apiKey, services, config.caCert, { key: config.lanKey, prefixes: config.lanIpv6Prefixes, host: config.lanHost, port: config.port, doc: createDocStore(db, 'lan-access') }, config.claudeKey ?? ''))
  // La page invité du réseau (« Chez Matou ») est la WebApp elle-même (`/chezmatou`, sans clé de la WebApp) : même fichier, pas de cache (l'adresse porte la clé de la page), jamais envoyée en référent.
  // Aucun en-tête n'interdit le cadre : l'onglet « Page invité » l'aperçoit dans un iframe de même origine.
  app.get('/chezmatou', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.sendFile(resolve(config.webDir, 'index.html'))
  })
  // L'ancien nom : redirigé en gardant la query (`?k=`).
  app.get('/invite', (req, res) => res.redirect(302, `/chezmatou${req.url.slice('/invite'.length)}`))
  // La WebApp compilée : index.html à la racine, les scripts et styles dans assets/.
  app.use(express.static(config.webDir, { index: 'index.html' }))
  app.use(notFound)
  app.use(errorHandler)
  return app
}
